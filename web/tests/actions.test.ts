import { beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";

const state = vi.hoisted(() => ({
  limited: false,
  limits: [] as string[],
  user: null as { id: string } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("better-auth", () => ({
  betterAuth: () => ({
    api: {
      getSession: async () =>
        state.user
          ? {
              session: { createdAt: new Date(), id: "session" },
              user: { email: "a@b.c", id: state.user.id },
            }
          : null,
    },
  }),
}));
vi.mock("better-auth/adapters/drizzle", () => ({ drizzleAdapter: () => ({}) }));
vi.mock("better-auth/next-js", () => ({ nextCookies: () => ({}) }));
vi.mock("better-auth/plugins", () => ({ emailOTP: () => ({}) }));
vi.mock("@better-auth/passkey", () => ({ passkey: () => ({}) }));
vi.mock("@/server/email", () => ({
  otpEmail: () => ({}),
  sendEmail: async () => {},
}));
vi.mock("@/server/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/db/client")>()),
  admin: () => ({ db: {} }),
  pgError: () => null,
  viewer: (viewerId: string | null) => ({ viewerId }),
}));
vi.mock("@/server/security", async () => {
  const { UserError } = await import("@omerdlw/base-framework/utils");
  return {
    apiErrorResponse: (
      error: unknown,
      { fallback = "Server", status = 500 } = {},
    ) =>
      error instanceof UserError
        ? Response.json({ error: error.message }, { status: error.status })
        : Response.json({ error: fallback }, { status }),
    assertSameOrigin: (request: Request) => {
      if (request.headers.get("origin") !== new URL(request.url).origin) {
        throw new UserError("Bad request", 403);
      }
    },
    checkRateLimit: async (key: string) => {
      state.limits.push(key);
      return { success: !state.limited };
    },
    getClientIp: () => "1.2.3.4",
    getRedisClient: () => null,
    isCronRequest: (request: Request) =>
      request.headers.get("authorization") === "Bearer cron",
    rateLimitResponse: async (key: string) => {
      state.limits.push(key);
      return state.limited ? Response.json({}, { status: 429 }) : null;
    },
  };
});

const {
  action,
  ID,
  OFFSET,
  oneOf,
  pageLoader,
  readAction,
  TMDB_ID,
  writeAction,
} = await import("@/server/action");
const { route } = await import("@/server/route");
const { BAD_REQUEST, ok, RATE_LIMITED } = await import("@/lib/result");

const USER = "0b6f7a4e-2c1d-4e5f-8a9b-0c1d2e3f4a5b";

beforeEach(() => {
  state.limited = false;
  state.limits = [];
  state.user = null;
});

describe("action input", () => {
  const echo = action(
    { fallback: "Failed", input: [TMDB_ID, ID], name: "Echo" },
    async ([tmdbId, id]) => ok({ id, tmdbId }),
  );

  test("passes parsed arguments to the work", async () => {
    expect(await echo(550, USER)).toEqual({
      id: USER,
      success: true,
      tmdbId: 550,
    });
  });

  test.each([
    ["a zero id", [0, USER]],
    ["a fractional id", [1.5, USER]],
    ["an unsafe id", [2 ** 53, USER]],
    ["a numeric string", ["550", USER]],
    ["a malformed uuid", [550, "not-a-uuid"]],
    ["a missing argument", [550]],
    ["an extra argument", [550, USER, "extra"]],
  ])("rejects %s without running the work", async (_, args) => {
    const work = vi.fn(async () => ok());
    const guarded = action(
      { fallback: "Failed", input: [TMDB_ID, ID], name: "Guarded" },
      work,
    );
    expect(
      await (guarded as (...raw: unknown[]) => Promise<unknown>)(...args),
    ).toEqual({ error: BAD_REQUEST, success: false });
    expect(work).not.toHaveBeenCalled();
  });

  test("accepts an omitted optional trailing argument", async () => {
    const optional = action(
      { fallback: "Failed", input: [ID, z.string().optional()], name: "Opt" },
      async ([id, name]) => ok({ id, name: name ?? null }),
    );
    expect(await optional(USER)).toEqual({
      id: USER,
      name: null,
      success: true,
    });
  });

  test("a refinement's message reaches the caller", async () => {
    const refined = action(
      {
        fallback: "Failed",
        input: [z.string().refine((value) => value.length > 2, "Too short")],
        name: "Refined",
      },
      async () => ok(),
    );
    expect(await refined("ab")).toEqual({ error: "Too short", success: false });
  });

  test("invalid replaces the generic message", async () => {
    const named = action(
      {
        fallback: "Failed",
        input: [z.string().min(1)],
        invalid: "Give it a name",
        name: "Named",
      },
      async () => ok(),
    );
    expect(await named("")).toEqual({
      error: "Give it a name",
      success: false,
    });
  });
});

describe("action errors", () => {
  test("a thrown error becomes the fallback", async () => {
    const broken = action(
      { fallback: "Couldn't do it", input: [], name: "Broken" },
      async () => {
        throw new Error("boom");
      },
    );
    expect(await broken()).toEqual({ error: "Couldn't do it", success: false });
  });

  test("message maps a known error", async () => {
    const full = action(
      {
        fallback: "Couldn't do it",
        input: [],
        message: (error) =>
          error instanceof RangeError ? "That list is full" : null,
        name: "Full",
      },
      async () => {
        throw new RangeError("full");
      },
    );
    expect(await full()).toEqual({
      error: "That list is full",
      success: false,
    });
  });
});

describe("readAction", () => {
  const whoAmI = readAction(
    { fallback: "Failed", input: [], name: "Who" },
    async (_, { userId }) => ok({ userId }),
  );

  test("sees no one when signed out", async () => {
    expect(await whoAmI()).toEqual({ success: true, userId: null });
  });

  test("sees the signed-in user", async () => {
    state.user = { id: USER };
    expect(await whoAmI()).toEqual({ success: true, userId: USER });
  });
});

describe("writeAction", () => {
  const write = (options: { perMinute?: number | null; scope?: string } = {}) =>
    writeAction(
      { ...options, fallback: "Failed", input: [], name: "Write" },
      async (_, { userId }) => ok({ userId }),
    );

  test("refuses a signed-out caller", async () => {
    const result = await write()();
    expect(result.success).toBe(false);
    expect(state.limits).toEqual([]);
  });

  test("runs for a signed-in caller under its scope's limit", async () => {
    state.user = { id: USER };
    expect(await write({ scope: "lists" })()).toEqual({
      success: true,
      userId: USER,
    });
    expect(state.limits).toEqual([`lists:${USER}`]);
  });

  test("stops at the rate limit", async () => {
    state.user = { id: USER };
    state.limited = true;
    expect(await write()()).toEqual({ error: RATE_LIMITED, success: false });
  });

  test("perMinute null skips the limit", async () => {
    state.user = { id: USER };
    state.limited = true;
    expect(await write({ perMinute: null })()).toEqual({
      success: true,
      userId: USER,
    });
    expect(state.limits).toEqual([]);
  });

  test("validates before it reads the session", async () => {
    const strict = writeAction(
      { fallback: "Failed", input: [ID], name: "Strict" },
      async () => ok(),
    );
    expect(await (strict as (raw: unknown) => Promise<unknown>)(42)).toEqual({
      error: BAD_REQUEST,
      success: false,
    });
    expect(state.limits).toEqual([]);
  });
});

describe("pageLoader", () => {
  const SORTS = { newest: "Newest", oldest: "Oldest" };
  const load = pageLoader(
    z.object({ id: ID, offset: OFFSET, sort: oneOf(SORTS, "newest") }),
    async ({ offset, sort }) => ({ items: [sort], next: offset }),
  );

  test("passes a clean query to the work", async () => {
    expect(await load({ id: USER, offset: 20, sort: "oldest" })).toEqual({
      items: ["oldest"],
      next: 20,
    });
  });

  test("falls back field by field", async () => {
    const raw = { id: USER, offset: -3, sort: "sideways" };
    expect(await load(raw as never)).toEqual({ items: ["newest"], next: 0 });
  });

  test("a field without a fallback empties the page", async () => {
    const work = vi.fn();
    const strict = pageLoader(z.object({ id: ID }), work);
    expect(await strict({ id: "nope" })).toEqual({ items: [], next: null });
    expect(work).not.toHaveBeenCalled();
  });
});

describe("route", () => {
  const SITE = "https://guffin.test";
  const NONE = { params: Promise.resolve({}) };
  const call = (
    handler: (request: Request, context: typeof NONE) => Promise<Response>,
    init: RequestInit & { path?: string } = {},
    context = NONE,
  ) =>
    handler(new Request(`${SITE}${init.path ?? "/api/x"}`, init), context).then(
      async (response) => ({
        body: await response.json(),
        status: response.status,
      }),
    );

  test("parses the query and answers with json", async () => {
    const echo = route({ query: z.object({ id: ID }) }, async ({ query }) => ({
      id: query.id,
    }));
    expect(await call(echo, { path: `/api/x?id=${USER}` })).toEqual({
      body: { id: USER },
      status: 200,
    });
  });

  test("a bad query is a 400 before the work runs", async () => {
    const work = vi.fn(async () => ({}));
    const strict = route({ query: z.object({ id: ID }) }, work);
    expect(await call(strict, { path: "/api/x?id=nope" })).toEqual({
      body: { error: BAD_REQUEST },
      status: 400,
    });
    expect(work).not.toHaveBeenCalled();
  });

  test("a refinement's message reaches the caller", async () => {
    const confirm = route(
      {
        body: z.object({
          word: z.unknown().refine((value) => value === "DELETE", "Type it"),
        }),
      },
      async () => ({ done: true }),
    );
    const init = {
      body: JSON.stringify({ word: "nope" }),
      headers: { origin: SITE },
      method: "POST",
    };
    expect(await call(confirm, init)).toEqual({
      body: { error: "Type it" },
      status: 400,
    });
  });

  test("a write from another origin is refused", async () => {
    const write = route({}, async () => ({ done: true }));
    const result = await call(write, {
      headers: { origin: "https://elsewhere.test" },
      method: "POST",
    });
    expect(result.status).toBe(403);
  });

  test("a user route refuses a signed-out caller", async () => {
    const mine = route({ caller: "user" }, async ({ user }) => ({
      id: user.id,
    }));
    expect((await call(mine)).status).toBe(401);
  });

  test("the limit is keyed by user, or by address when signed out", async () => {
    const limited = route(
      { caller: "viewer", limit: { perMinute: 5, scope: "probe" } },
      async () => ({}),
    );
    await call(limited);
    state.user = { id: USER };
    await call(limited);
    expect(state.limits).toEqual(["probe:1.2.3.4", `probe:${USER}`]);
  });

  test("over the limit, the limiter's answer is returned", async () => {
    state.limited = true;
    const limited = route(
      { limit: { perMinute: 5, scope: "probe" } },
      async () => ({}),
    );
    expect((await call(limited)).status).toBe(429);
  });

  test("a cron route skips the origin check but needs the secret", async () => {
    const cron = route({ caller: "cron" }, async () => ({ pruned: 1 }));
    expect((await call(cron, { method: "POST" })).status).toBe(401);
    expect(
      await call(cron, {
        headers: { authorization: "Bearer cron" },
        method: "POST",
      }),
    ).toEqual({ body: { pruned: 1 }, status: 200 });
  });

  test("route params are parsed", async () => {
    const one = route(
      { params: z.object({ sessionId: z.string().min(1) }) },
      async ({ params }) => params,
    );
    expect(
      await call(one, {}, {
        params: Promise.resolve({ sessionId: "abc" }),
      } as typeof NONE),
    ).toEqual({ body: { sessionId: "abc" }, status: 200 });
  });

  test("a thrown error becomes the fallback", async () => {
    const broken = route({ fallback: "Prune failed" }, async () => {
      throw new Error("boom");
    });
    expect(await call(broken)).toEqual({
      body: { error: "Prune failed" },
      status: 500,
    });
  });
});
