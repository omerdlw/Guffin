import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { passkey } from "@better-auth/passkey";
import {
  getSiteUrl,
  report,
  trimToNull,
  UserError,
} from "@omerdlw/base-framework/utils";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { admin, type Session, viewer } from "@/server/db/client";
import {
  authAccounts,
  authPasskeys,
  authSessions,
  authUsers,
  authVerifications,
} from "@/server/db/schema";
import { otpEmail, sendEmail } from "@/server/email";
import { getRedisClient } from "@/server/security";
import {
  AUTH_COOKIE_PREFIX,
  OAUTH_PROVIDERS,
  SEED_EMAIL_DOMAIN,
} from "@/lib/site";

const DAY = 60 * 60 * 24;

function socialProviders(): BetterAuthOptions["socialProviders"] {
  const providers: NonNullable<BetterAuthOptions["socialProviders"]> = {};
  for (const provider of OAUTH_PROVIDERS) {
    const prefix = provider.toUpperCase();
    const clientId = trimToNull(process.env[`${prefix}_CLIENT_ID`]);
    const clientSecret = trimToNull(process.env[`${prefix}_CLIENT_SECRET`]);
    if (!clientId || !clientSecret) continue;
    providers[provider] = { clientId, clientSecret };
  }
  return providers;
}

function rateLimitStorage(): NonNullable<
  BetterAuthOptions["rateLimit"]
>["customStorage"] {
  const redis = getRedisClient();
  if (!redis) return undefined;
  return {
    async consume(key, { max, window }) {
      const slot = `auth-rl:${key}`;
      try {
        const [count, , ttl] = await redis
          .multi()
          .incr(slot)
          .expire(slot, window, "NX")
          .ttl(slot)
          .exec<[number, 0 | 1, number]>();
        if (count <= max) return { allowed: true, retryAfter: null };
        return { allowed: false, retryAfter: ttl > 0 ? ttl : window };
      } catch (error) {
        report("Auth rate limit", error, "warn");
        return { allowed: true, retryAfter: null };
      }
    },
  };
}

const siteUrl = getSiteUrl();

export const auth = betterAuth({
  account: {
    accountLinking: {
      allowDifferentEmails: true,
      allowUnlinkingAll: true,
      enabled: true,
      trustedProviders: ["google", "github"],
    },
  },
  advanced: {
    cookiePrefix: AUTH_COOKIE_PREFIX,
    database: { generateId: "uuid" },
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"],
    },
  },
  baseURL: siteUrl,
  database: drizzleAdapter(admin().db, {
    provider: "pg",
    schema: {
      account: authAccounts,
      passkey: authPasskeys,
      session: authSessions,
      user: authUsers,
      verification: authVerifications,
    },
  }),
  emailAndPassword: { enabled: false },
  plugins: [
    emailOTP({
      allowedAttempts: 5,
      changeEmail: { enabled: true },
      expiresIn: 600,
      otpLength: 6,
      async sendVerificationOTP({ email, otp, type }) {
        await sendEmail(otpEmail(email, otp, type));
      },
      storeOTP: "hashed",
    }),
    passkey({
      origin: siteUrl,
      rpID: new URL(siteUrl).hostname,
      rpName: "Guffin",
      schema: { passkey: { fields: { credentialID: "credentialId" } } },
    }),
    nextCookies(),
  ],
  rateLimit: {
    customRules: {
      "/get-session": false,
      "/email-otp/send-verification-otp": { max: 5, window: 60 },
      "/sign-in/email-otp": { max: 10, window: 60 },
    },
    customStorage: rateLimitStorage(),
    enabled: true,
    storage: getRedisClient() ? undefined : "memory",
  },
  secret: process.env.BETTER_AUTH_SECRET,
  session: {
    cookieCache: { enabled: true, maxAge: 5 * 60 },
    expiresIn: 30 * DAY,
    freshAge: DAY,
    updateAge: DAY,
  },
  socialProviders: socialProviders(),
  telemetry: { enabled: false },
  trustedOrigins: [siteUrl],
});

export interface AuthUser {
  email: string;
  id: string;
  sessionCreatedAt: Date;
  sessionId: string;
}

const MAX_AUTH_AGE_MS = 10 * 60 * 1000;

const NOT_A_SEED_ACCOUNT = "This is not a test account";

export const getOptionalUser = cache(async (): Promise<AuthUser | null> => {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return null;
    return {
      email: session.user.email,
      id: session.user.id,
      sessionCreatedAt: new Date(session.session.createdAt),
      sessionId: session.session.id,
    };
  } catch (error) {
    unstable_rethrow(error);
    report("Read session", error);
    return null;
  }
});

export const getViewerSession = cache(async (): Promise<Session> => {
  const user = await getOptionalUser();
  return viewer(user?.id ?? null);
});

export async function requireUser({
  redirectTo,
}: { redirectTo?: string } = {}): Promise<AuthUser> {
  const user = await getOptionalUser();
  if (user) return user;
  if (redirectTo) redirect(redirectTo);
  throw new UserError("Authentication required", 401);
}

export async function requireRecentAuthentication(): Promise<AuthUser> {
  const user = await requireUser();
  if (Date.now() - user.sessionCreatedAt.getTime() > MAX_AUTH_AGE_MS) {
    throw new UserError(
      "For your security, please sign in again to continue",
      403,
    );
  }
  return user;
}

export async function signInSeedAccount(value: unknown): Promise<string> {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !email.endsWith(`@${SEED_EMAIL_DOMAIN}`)) {
    throw new UserError(NOT_A_SEED_ACCOUNT, 403);
  }

  const [seed] = await admin()
    .db.select({ id: authUsers.id })
    .from(authUsers)
    .where(and(eq(authUsers.email, email), eq(authUsers.isSeed, true)))
    .limit(1);
  if (!seed) throw new UserError(NOT_A_SEED_ACCOUNT, 403);

  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });
  await auth.api.signInEmailOTP({
    body: { email, otp },
    headers: await headers(),
  });
  return seed.id;
}
