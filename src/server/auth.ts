import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { passkey } from "@better-auth/passkey";
import {
  getSiteUrl,
  report,
  trimToNull,
  UserError,
} from "@omerdlw/base-framework/utils";
import {
  betterAuth,
  type BetterAuthOptions,
  type GenericEndpointContext,
} from "better-auth";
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
import { newSignInEmail, otpEmail, sendEmail } from "@/server/email";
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

/** Browsers that signed in before, remembered so their sign-ins stay quiet. */
const KNOWN_DEVICE_COOKIE = `${AUTH_COOKIE_PREFIX}.known_device`;
const KNOWN_DEVICE_LIMIT = 5;
const KNOWN_DEVICE_MAX_AGE = 365 * DAY;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A brand-new account's first sign-ins send no alert. */
const NEW_ACCOUNT_GRACE_MS = 10 * 60 * 1000;

interface CreatedSession {
  createdAt: Date;
  id: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  userId: string;
}

function background(task: () => Promise<void>): void {
  const run = () =>
    task().catch((error: unknown) => {
      report("New sign-in email", error, "warn");
    });
  try {
    after(run);
  } catch {
    void run();
  }
}

/**
 * Emails the account owner when a browser that hasn't signed in to this
 * account before does, so a stolen session or code doesn't go unseen.
 */
async function noticeSignIn(
  session: CreatedSession,
  ctx: GenericEndpointContext | null,
): Promise<void> {
  if (!ctx) return;
  const secret = ctx.context.secret;
  const stored = await ctx.getSignedCookie(KNOWN_DEVICE_COOKIE, secret);
  const known = stored ? stored.split("_").filter((id) => UUID.test(id)) : [];
  const seen = known.includes(session.userId);
  await ctx.setSignedCookie(
    KNOWN_DEVICE_COOKIE,
    [session.userId, ...known.filter((id) => id !== session.userId)]
      .slice(0, KNOWN_DEVICE_LIMIT)
      .join("_"),
    secret,
    {
      httpOnly: true,
      maxAge: KNOWN_DEVICE_MAX_AGE,
      path: "/",
      sameSite: "lax",
      secure: siteUrl.startsWith("https://"),
    },
  );
  if (seen) return;

  const [user] = await admin()
    .db.select({
      createdAt: authUsers.createdAt,
      email: authUsers.email,
      isSeed: authUsers.isSeed,
    })
    .from(authUsers)
    .where(eq(authUsers.id, session.userId))
    .limit(1);
  if (!user || user.isSeed) return;
  const age = session.createdAt.getTime() - user.createdAt.getTime();
  if (age < NEW_ACCOUNT_GRACE_MS) return;

  const headers = ctx.request?.headers ?? ctx.headers;
  const message = newSignInEmail(user.email, siteUrl, {
    country: trimToNull(headers?.get("cf-ipcountry")),
    createdAt: session.createdAt,
    ipAddress: trimToNull(session.ipAddress),
    sessionId: session.id,
    userAgent: trimToNull(session.userAgent),
  });
  background(() => sendEmail(message));
}

export const auth = betterAuth({
  account: {
    accountLinking: {
      allowDifferentEmails: false,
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
  databaseHooks: {
    session: {
      create: {
        async after(session, ctx) {
          try {
            await noticeSignIn(session, ctx);
          } catch (error) {
            report("New sign-in check", error, "warn");
          }
        },
      },
    },
  },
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

export async function listSessions(user: AuthUser) {
  const rows = await admin()
    .db.select({
      createdAt: authSessions.createdAt,
      id: authSessions.id,
      ipAddress: authSessions.ipAddress,
      updatedAt: authSessions.updatedAt,
      userAgent: authSessions.userAgent,
    })
    .from(authSessions)
    .where(
      and(
        eq(authSessions.userId, user.id),
        gt(authSessions.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(authSessions.updatedAt));
  return rows.map((session) => ({
    created_at: session.createdAt.toISOString(),
    ip_address: session.ipAddress,
    is_current: session.id === user.sessionId,
    last_seen_at: session.updatedAt.toISOString(),
    session_id: session.id,
    user_agent: session.userAgent,
  }));
}

export async function revokeSession(
  userId: string,
  sessionId: string,
): Promise<void> {
  await admin()
    .db.delete(authSessions)
    .where(
      and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId)),
    );
}

export async function revokeOtherSessions(user: AuthUser): Promise<void> {
  await admin()
    .db.delete(authSessions)
    .where(
      and(
        eq(authSessions.userId, user.id),
        ne(authSessions.id, user.sessionId),
      ),
    );
}

export async function deleteAccount(userId: string): Promise<void> {
  await admin().db.delete(authUsers).where(eq(authUsers.id, userId));
}
