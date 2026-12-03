import "server-only";
import { NextResponse } from "next/server";
import { UserError } from "@omerdlw/base-framework/utils";
import type { z } from "zod";
import {
  apiErrorResponse,
  assertSameOrigin,
  getClientIp,
  isCronRequest,
  rateLimitResponse,
} from "@/infrastructure/security";
import { BAD_REQUEST } from "@/shared/result";
import { type AuthUser, getOptionalUser, requireUser } from "./server";

type Caller = "anyone" | "cron" | "user" | "viewer";

type Schema = z.ZodType | undefined;

type Parsed<S extends Schema> = S extends z.ZodType ? z.output<S> : undefined;

type UserOf<C extends Caller> = C extends "user"
  ? AuthUser
  : C extends "viewer"
    ? AuthUser | null
    : null;

interface RouteOptions<
  C extends Caller,
  Q extends Schema,
  B extends Schema,
  P extends Schema,
> {
  body?: B;
  caller?: C;
  fallback?: string;
  limit?: { perMinute: number; scope: string };
  name?: string;
  params?: P;
  query?: Q;
  status?: number;
}

interface RouteInput<
  C extends Caller,
  Q extends Schema,
  B extends Schema,
  P extends Schema,
> {
  body: Parsed<B>;
  params: Parsed<P>;
  query: Parsed<Q>;
  request: Request;
  user: UserOf<C>;
}

type RouteContext = { params: Promise<Record<string, string | string[]>> };

const SAFE_METHODS = new Set(["GET", "HEAD"]);

function read<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const custom = result.error.issues.find((issue) => issue.code === "custom");
  throw new UserError(custom?.message ?? BAD_REQUEST, 400);
}

async function callerOf(caller: Caller): Promise<AuthUser | null> {
  if (caller === "user") return requireUser();
  if (caller === "viewer") return getOptionalUser();
  return null;
}

export function route<
  C extends Caller = "anyone",
  Q extends Schema = undefined,
  B extends Schema = undefined,
  P extends Schema = undefined,
>(
  options: RouteOptions<C, Q, B, P>,
  work: (input: RouteInput<C, Q, B, P>) => Promise<object | Response | null>,
): (request: Request, context: RouteContext) => Promise<Response> {
  const { caller = "anyone", fallback, limit, name, status } = options;
  return async (request, context) => {
    if (caller === "cron" && !isCronRequest(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    try {
      if (caller !== "cron" && !SAFE_METHODS.has(request.method)) {
        assertSameOrigin(request);
      }
      const user = await callerOf(caller);
      if (limit) {
        const key = `${limit.scope}:${user?.id ?? getClientIp(request)}`;
        const limited = await rateLimitResponse(key, limit.perMinute);
        if (limited) return limited;
      }
      const result = await work({
        body: (options.body &&
          read(
            options.body,
            await request.json().catch(() => ({})),
          )) as Parsed<B>,
        params: (options.params &&
          read(options.params, await context.params)) as Parsed<P>,
        query: (options.query &&
          read(
            options.query,
            Object.fromEntries(new URL(request.url).searchParams),
          )) as Parsed<Q>,
        request,
        user: user as UserOf<C>,
      });
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (error) {
      return apiErrorResponse(error, { fallback, name, status });
    }
  };
}
