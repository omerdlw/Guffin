import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { report, UserError } from "@omerdlw/base-framework/utils";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/infrastructure/auth/server";
import { admin, type Session, viewer } from "@/infrastructure/db/client";
import { toServerMessage } from "@/infrastructure/db/errors";
import { authUsers } from "@/infrastructure/db/schema";
import { checkRateLimit } from "@/infrastructure/security";
import { UUID_PATTERN } from "@/shared/http";
import {
  type ActionResult,
  BAD_REQUEST,
  fail,
  RATE_LIMITED,
} from "@/shared/result";
import { SEED_EMAIL_DOMAIN } from "./model";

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

export const TMDB_ID = z.int().positive();

export const ID = z.string().regex(UUID_PATTERN);

export const OFFSET = z.int().nonnegative().catch(0);

export const oneOf = <K extends string>(
  table: Record<K, unknown>,
  fallback: NoInfer<K>,
) => z.enum(Object.keys(table) as [K, ...K[]]).catch(fallback);

interface Page {
  items: unknown[];
  next: number | null;
}

export function pageLoader<I extends z.ZodType, P extends Page>(
  input: I,
  work: (input: z.output<I>) => Promise<P>,
): (raw: z.input<I>) => Promise<P> {
  return async (raw) => {
    const parsed = input.safeParse(raw);
    return parsed.success
      ? work(parsed.data)
      : ({ items: [], next: null } as Page as P);
  };
}

type Inputs = readonly z.core.SomeType[];

type Args<I extends Inputs> = z.input<z.ZodTuple<I, null>>;

type Parsed<I extends Inputs> = z.output<z.ZodTuple<I, null>>;

interface ActionOptions<I extends Inputs> {
  fallback: string;
  input: I;
  invalid?: string;
  message?: (error: unknown) => string | null;
  name: string;
}

interface WriteOptions<I extends Inputs> extends ActionOptions<I> {
  perMinute?: number | null;
  scope?: string;
}

function parse<I extends Inputs>(
  options: ActionOptions<I>,
  args: readonly unknown[],
): { args: Parsed<I> } | { error: string } {
  const result = z
    .tuple(options.input as unknown as [z.ZodType])
    .safeParse([...args]);
  if (result.success) return { args: result.data as unknown as Parsed<I> };
  const custom = result.error.issues.find((issue) => issue.code === "custom");
  return { error: custom?.message ?? options.invalid ?? BAD_REQUEST };
}

async function run<T extends object>(
  options: ActionOptions<Inputs>,
  work: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await work();
  } catch (error) {
    report(options.name, error);
    return fail(
      options.message?.(error) ??
        toServerMessage(error, { fallback: options.fallback }),
    );
  }
}

export function action<const I extends Inputs, T extends object = object>(
  options: ActionOptions<I>,
  work: (args: Parsed<I>) => Promise<ActionResult<T>>,
): (...args: Args<I>) => Promise<ActionResult<T>> {
  return async (...raw) => {
    const input = parse(options, raw);
    if ("error" in input) return fail(input.error);
    return run(options, () => work(input.args));
  };
}

export function readAction<const I extends Inputs, T extends object = object>(
  options: ActionOptions<I>,
  work: (
    args: Parsed<I>,
    context: { session: Session; userId: string | null },
  ) => Promise<ActionResult<T>>,
): (...args: Args<I>) => Promise<ActionResult<T>> {
  return async (...raw) => {
    const input = parse(options, raw);
    if ("error" in input) return fail(input.error);
    return run(options, async () => {
      const userId = (await getOptionalUser())?.id ?? null;
      return work(input.args, { session: viewer(userId), userId });
    });
  };
}

export function writeAction<const I extends Inputs, T extends object = object>(
  options: WriteOptions<I>,
  work: (
    args: Parsed<I>,
    context: { session: Session; userId: string },
  ) => Promise<ActionResult<T>>,
): (...args: Args<I>) => Promise<ActionResult<T>> {
  const { perMinute = 120, scope = "account-change" } = options;
  return async (...raw) => {
    const input = parse(options, raw);
    if ("error" in input) return fail(input.error);
    return run(options, async () => {
      const user = await requireUser();
      if (perMinute !== null) {
        const limit = await checkRateLimit(`${scope}:${user.id}`, perMinute);
        if (!limit.success) return fail(RATE_LIMITED);
      }
      return work(input.args, { session: viewer(user.id), userId: user.id });
    });
  };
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
