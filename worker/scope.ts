import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestScope {
  cleanups: (() => Promise<unknown>)[];
  closed: boolean;
  values: Map<string, unknown>;
}

const SCOPE_KEY = "__guffinRequestScope";

type ScopeHolder = typeof globalThis & {
  [SCOPE_KEY]?: AsyncLocalStorage<RequestScope>;
};

const holder = globalThis as ScopeHolder;
const storage = (holder[SCOPE_KEY] ??= new AsyncLocalStorage<RequestScope>());

interface Waiter {
  waitUntil(promise: Promise<unknown>): void;
}

async function close(scope: RequestScope): Promise<void> {
  if (scope.closed) return;
  scope.closed = true;
  const cleanups = scope.cleanups.splice(0);
  await Promise.allSettled(cleanups.map((cleanup) => cleanup()));
}

function closeWhenSent(
  response: Response,
  scope: RequestScope,
  ctx: Waiter,
): Response {
  if (!response.body || response.status === 101) {
    ctx.waitUntil(close(scope));
    return response;
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    ctx.waitUntil(close(scope));
  };
  const reader = response.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          finish();
        } else {
          controller.enqueue(value);
        }
      } catch (error) {
        controller.error(error);
        finish();
      }
    },
    cancel(reason) {
      finish();
      return reader.cancel(reason);
    },
  });
  return new Response(body, {
    headers: response.headers,
    status: response.status,
    statusText: response.statusText,
  });
}

export async function withRequestScope(
  ctx: Waiter,
  run: () => Promise<Response>,
): Promise<Response> {
  const scope: RequestScope = {
    cleanups: [],
    closed: false,
    values: new Map(),
  };
  return storage.run(scope, async () => {
    try {
      return closeWhenSent(await run(), scope, ctx);
    } catch (error) {
      ctx.waitUntil(close(scope));
      throw error;
    }
  });
}
