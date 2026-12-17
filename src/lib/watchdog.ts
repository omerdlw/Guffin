const STUCK_MS = 10_000;
const CHECK_MS = 2_000;
const JOURNAL_SIZE = 60;

interface Flight {
  url: string;
  start: number;
  headersAt: number | null;
  action: boolean;
}

const startedAt = performance.now();
const elapsed = () => Math.round(performance.now() - startedAt);
const shortUrl = (url: string) =>
  url.replace(location.origin, "").slice(0, 140);
const journal: string[] = [];
const note = (event: string) => {
  journal.push(`${elapsed()} ${event}`);
  if (journal.length > JOURNAL_SIZE) journal.shift();
};

function describeValue(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") {
    return typeof value === "function"
      ? `fn ${(value as { name?: string }).name || "anon"}`
      : typeof value === "string"
        ? value.slice(0, 120)
        : value;
  }
  if (depth > 1) return Object.prototype.toString.call(value);
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {
    kind: (value as object).constructor?.name ?? "Object",
  };
  for (const key of [
    "status",
    "reason",
    "value",
    "_debugInfo",
    "displayName",
    "href",
    "src",
  ]) {
    if (key in record) out[key] = describeValue(record[key], depth + 1);
  }
  if (Object.keys(out).length === 1)
    out.keys = Object.keys(record).slice(0, 12);
  return out;
}

type Fiber = {
  tag: number;
  type: unknown;
  return: Fiber | null;
  alternate: Fiber | null;
  memoizedState: unknown;
  updateQueue: unknown;
  key: string | null;
};

const SUSPENSE = 13;

function fiberOf(element: Element): Fiber | null {
  const key = Object.keys(element).find((name) =>
    name.startsWith("__reactFiber$"),
  );
  return key
    ? ((element as unknown as Record<string, Fiber>)[key] ?? null)
    : null;
}

const nameOf = (fiber: Fiber) => {
  const type = fiber.type as
    { displayName?: string; name?: string } | string | null;
  return typeof type === "string"
    ? type
    : (type?.displayName ?? type?.name ?? `tag${fiber.tag}`);
};

const LAZY = Symbol.for("react.lazy");
const ELEMENTS = new Set([
  Symbol.for("react.element"),
  Symbol.for("react.transitional.element"),
]);

const typeName = (type: unknown): string => {
  if (typeof type === "string") return type;
  if (typeof type === "function")
    return (
      (type as { displayName?: string; name?: string }).displayName ||
      (type as { name?: string }).name ||
      "anon"
    );
  if (type && typeof type === "object") {
    const record = type as { $$typeof?: symbol; displayName?: string };
    if (record.$$typeof === LAZY) return "lazy";
    return record.displayName ?? String(record.$$typeof ?? "object");
  }
  return String(type);
};

function unresolvedIn(root: unknown): unknown[] {
  const found: unknown[] = [];
  const seen = new Set<object>();
  let budget = 30_000;
  const visit = (value: unknown, path: string[]): void => {
    if (!value || typeof value !== "object" || found.length >= 12) return;
    if (seen.has(value) || --budget < 0) return;
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) visit(item, path);
      return;
    }
    const record = value as Record<string, unknown> & {
      $$typeof?: symbol;
      status?: unknown;
      then?: unknown;
    };
    if (record.$$typeof === LAZY) {
      const payload = record._payload as
        { status?: string; value?: unknown; reason?: unknown } | undefined;
      if (payload && typeof payload.status === "string") {
        if (payload.status !== "fulfilled")
          found.push({
            kind: "lazy",
            path: path.slice(-8).join(" > "),
            reason: describeValue(payload.reason),
            status: payload.status,
            value: describeValue(payload.value),
          });
        else visit(payload.value, path);
      } else visit(payload, path);
      return;
    }
    if (record.$$typeof && ELEMENTS.has(record.$$typeof)) {
      const type = record.type as {
        $$typeof?: symbol;
        _payload?: { status?: string };
      };
      const name = typeName(type);
      if (type?.$$typeof === LAZY && type._payload?.status !== "fulfilled")
        found.push({
          kind: "client module",
          path: [...path, name].slice(-8).join(" > "),
          status: type._payload?.status ?? "?",
        });
      const props = record.props as Record<string, unknown> | undefined;
      if (props)
        for (const [key, child] of Object.entries(props))
          visit(
            child,
            key === "children" ? [...path, name] : [...path, `${name}.${key}`],
          );
      return;
    }
    if (
      typeof record.then === "function" &&
      typeof record.status === "string"
    ) {
      if (record.status !== "fulfilled")
        found.push({
          kind: "promise",
          path: path.slice(-8).join(" > "),
          reason: describeValue(record.reason),
          status: record.status,
          value: describeValue(record.value),
        });
      else visit(record.value, path);
      return;
    }
    if (typeof record.then === "function") {
      found.push({
        kind: "untracked thenable",
        path: path.slice(-8).join(" > "),
      });
      return;
    }
    if (Object.getPrototypeOf(record) === Object.prototype)
      for (const [key, child] of Object.entries(record))
        visit(child, [...path.slice(0, -1), `${path.at(-1) ?? ""}.${key}`]);
  };
  visit(root, []);
  if (budget < 0) found.push({ kind: "scan budget exhausted" });
  return found;
}

function segmentData(children: unknown, depth = 0): unknown {
  if (!children || typeof children !== "object" || depth > 8) return null;
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = segmentData(child, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const props = (children as { props?: Record<string, unknown> }).props;
  if (!props) return null;
  const renderTree = props.renderTree as
    { data?: { rsc?: unknown; prefetchRsc?: unknown } } | undefined;
  if (renderTree?.data) {
    const look = (value: unknown) => {
      if (value === null) return "null";
      if (value === undefined) return "undefined";
      if (typeof value !== "object") return typeof value;
      const record = value as { status?: string; value?: unknown };
      if (typeof record.status === "string")
        return `promise ${record.status}${record.status === "fulfilled" ? (record.value === null ? " → null" : " → node") : ""}`;
      return "node";
    };
    return {
      isActive: props.isActive,
      prefetchRsc: look(renderTree.data.prefetchRsc),
      rsc: look(renderTree.data.rsc),
      unresolved: unresolvedIn(renderTree.data.rsc),
      url: props.url,
    };
  }
  return segmentData(props.children, depth + 1);
}

function suspenseReport(element: Element): unknown[] {
  const report: unknown[] = [];
  const path: string[] = [];
  for (let fiber = fiberOf(element); fiber; fiber = fiber.return) {
    path.push(nameOf(fiber));
    if (fiber.tag !== SUSPENSE) continue;
    const waits: unknown[] = [];
    for (const node of [fiber, fiber.alternate]) {
      const queue = node?.updateQueue;
      if (queue instanceof Set)
        for (const w of queue) waits.push(describeValue(w));
    }
    report.push({
      segment: segmentData(
        (fiber as Fiber & { memoizedProps?: { children?: unknown } })
          .memoizedProps?.children,
      ),
      key: fiber.key,
      showingFallback: fiber.memoizedState !== null,
      waits,
      owners: path.slice(-6).join(" < "),
    });
    if (report.length >= 3) break;
  }
  return report;
}

const scriptState = new Map<string, string>();
const registered = new Set<string>();

function trackChunks(): void {
  const turbopack = (
    globalThis as { TURBOPACK?: { push: (...a: unknown[]) => unknown } }
  ).TURBOPACK;
  if (turbopack && typeof turbopack.push === "function") {
    const push = turbopack.push.bind(turbopack);
    turbopack.push = (...args: unknown[]) => {
      const current = document.currentScript as HTMLScriptElement | null;
      const first = args[0];
      const source =
        current?.src ??
        (typeof first === "string"
          ? first
          : Array.isArray(first) && typeof first[0] === "string"
            ? first[0]
            : "?");
      registered.add(shortUrl(source).split("?")[0]);
      return push(...args);
    };
  }
  const watch = (script: HTMLScriptElement) => {
    if (!script.src || script.noModule || scriptState.has(script.src)) return;
    const url = script.src;
    scriptState.set(url, "pending");
    script.addEventListener("load", () => scriptState.set(url, "loaded"), {
      once: true,
    });
    script.addEventListener(
      "error",
      () => {
        scriptState.set(url, "error");
        note(`script error ${shortUrl(url)}`);
      },
      { once: true },
    );
  };
  for (const script of document.querySelectorAll<HTMLScriptElement>(
    "script[src]",
  )) {
    if (!script.noModule) scriptState.set(script.src, "initial");
  }
  new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (node instanceof HTMLScriptElement) {
          watch(node);
          note(`+script ${shortUrl(node.src)}`);
        }
  }).observe(document.documentElement, { childList: true, subtree: true });
}

function trackSkeletonHydration(): void {
  new MutationObserver((records) => {
    for (const record of records)
      if (
        record.attributeName === "data-hydrated" &&
        record.target instanceof Element &&
        record.target.hasAttribute("data-loading")
      )
        note(`skeleton client-rendered on ${location.pathname}`);
  }).observe(document.documentElement, {
    attributeFilter: ["data-hydrated"],
    attributes: true,
    subtree: true,
  });
}

function streamReport() {
  const markers: string[] = [];
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
  while (walker.nextNode()) {
    const data = (walker.currentNode as Comment).data;
    if (data === "$?" || data === "$!" || data === "$~") markers.push(data);
  }
  const flight = (self as unknown as { __next_f?: unknown[] }).__next_f;
  return {
    markers,
    unswapped: [...document.querySelectorAll("div[hidden][id^='S:']")].map(
      (node) => node.id,
    ),
    flightChunks: Array.isArray(flight) ? flight.length : null,
  };
}

function trackRouter(): void {
  let tries = 0;
  const attach = () => {
    const router = (
      window as unknown as { next?: { router?: Record<string, unknown> } }
    ).next?.router;
    if (!router) {
      if (++tries < 200) setTimeout(attach, 25);
      return;
    }
    for (const method of [
      "push",
      "replace",
      "refresh",
      "prefetch",
      "back",
      "forward",
      "hmrRefresh",
    ]) {
      const native = router[method];
      if (typeof native !== "function") continue;
      router[method] = function (this: unknown, ...args: unknown[]) {
        const caller = (new Error().stack ?? "")
          .split("\n")
          .slice(2, 5)
          .map((line) => line.trim().replace(location.origin, ""))
          .join(" | ");
        note(
          `router.${method} ${typeof args[0] === "string" ? args[0] : ""} ← ${caller.slice(0, 300)}`,
        );
        return (native as (...a: unknown[]) => unknown).apply(this, args);
      };
    }
    note("router tracked");
  };
  attach();
}

const linkState = new WeakMap<Element, string>();

function trackLinks(): void {
  for (const type of ["load", "error"])
    document.addEventListener(
      type,
      (event) => {
        if (event.target instanceof HTMLLinkElement)
          linkState.set(event.target, type);
      },
      true,
    );
}

function commitReport() {
  const key = Object.keys(document).find((name) =>
    name.startsWith("__reactContainer$"),
  );
  const host = key
    ? (document as unknown as Record<string, { stateNode?: unknown }>)[key]
    : null;
  const root = host?.stateNode as Record<string, unknown> | undefined;
  const lanes = (name: string) =>
    typeof root?.[name] === "number"
      ? (root[name] as number).toString(2)
      : null;
  const links = [
    ...document.querySelectorAll<HTMLLinkElement>(
      "link[rel='stylesheet'], link[rel='preload'][as='style']",
    ),
  ]
    .map((link) => ({
      href: shortUrl(link.href),
      rel: link.rel,
      state:
        linkState.get(link) ??
        (link.rel === "stylesheet" && link.sheet ? "sheet" : "no event"),
    }))
    .filter((link) => link.state !== "load" && link.state !== "sheet");
  const images = [...document.images]
    .filter((image) => !image.complete)
    .map((image) => shortUrl(image.currentSrc || image.src));
  return {
    suspendedCommit: root ? root.cancelPendingCommit != null : null,
    pendingLanes: lanes("pendingLanes"),
    suspendedLanes: lanes("suspendedLanes"),
    pingedLanes: lanes("pingedLanes"),
    links,
    images: images.slice(0, 8),
  };
}

function chunkReport() {
  const unregistered: string[] = [];
  const pending: string[] = [];
  for (const [url, state] of scriptState) {
    const path = shortUrl(url).split("?")[0];
    if (!path.includes("/_next/static/chunks/")) continue;
    if (state === "pending") pending.push(path);
    else if (state === "loaded" && !registered.has(path))
      unregistered.push(path);
  }
  return { pending, unregistered, registeredCount: registered.size };
}

export function watchStuckRoutes(): void {
  trackChunks();
  trackSkeletonHydration();
  trackLinks();
  trackRouter();
  Object.assign(window, {
    stuckChunks: chunkReport,
    stuckJournal: () => journal,
    stuckCommit: commitReport,
    stuckSuspense: () => {
      const skeleton = document.querySelector("[data-loading]");
      return skeleton ? suspenseReport(skeleton) : null;
    },
  });
  const flights = new Set<Flight>();
  const nativeFetch = window.fetch;
  window.fetch = function (input, init) {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );
    const flight: Flight = {
      action: headers.has("next-action"),
      headersAt: null,
      start: performance.now(),
      url,
    };
    const rsc = headers.has("rsc") ? " rsc" : "";
    note(`fetch${flight.action ? " ACTION" : ""}${rsc} ${shortUrl(url)}`);
    flights.add(flight);
    const pending = nativeFetch.call(this, input, init);
    pending.then(
      (response) => {
        flight.headersAt = performance.now();
        note(`  ← ${response.status} ${shortUrl(url)}`);
        setTimeout(() => flights.delete(flight), 60_000);
      },
      (error: unknown) => {
        note(`  ✕ ${String(error).slice(0, 60)} ${shortUrl(url)}`);
        flights.delete(flight);
      },
    );
    return pending;
  };

  for (const method of ["pushState", "replaceState"] as const) {
    const native = history[method].bind(history);
    history[method] = (state, unused, url) => {
      note(`history.${method} ${url ? shortUrl(String(url)) : "(same url)"}`);
      native(state, unused, url);
    };
  }
  addEventListener("popstate", () => note("popstate"));
  document.addEventListener("visibilitychange", () =>
    note(`visibility ${document.visibilityState}`),
  );
  addEventListener("pageshow", (event) =>
    note(`pageshow persisted=${event.persisted}`),
  );
  addEventListener("error", (event) =>
    note(`error ${String(event.message).slice(0, 120)}`),
  );
  addEventListener("unhandledrejection", (event) =>
    note(`rejection ${String(event.reason).slice(0, 120)}`),
  );
  const nativeError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (!String(args[0]).includes("[stuck-watchdog]"))
      note(`console.error ${args.map(String).join(" ").slice(0, 160)}`);
    nativeError(...args);
  };

  let since: number | null = null;
  let shown: Element | null = null;
  let reported: Element | null = null;
  let reportedAt = 0;
  let recheck = false;

  setInterval(() => {
    const skeleton = document.querySelector("[data-loading]");
    if (skeleton !== shown) {
      note(skeleton ? `skeleton on ${location.pathname}` : "skeleton gone");
      if (reported && shown === reported)
        console.error(
          "[stuck-watchdog] resolved",
          JSON.stringify({
            path: location.pathname,
            afterReportMs: Math.round(performance.now() - reportedAt),
          }),
        );
      shown = skeleton;
    }
    if (
      recheck &&
      skeleton &&
      skeleton === reported &&
      performance.now() - reportedAt > 30_000
    ) {
      recheck = false;
      console.error(
        "[stuck-watchdog] still stuck after 30s",
        JSON.stringify({
          stream: streamReport(),
          commit: commitReport(),
          suspense: suspenseReport(skeleton),
          journal: journal.slice(-25),
        }),
      );
    }
    if (!skeleton || document.visibilityState === "hidden") {
      since = null;
      return;
    }
    since ??= performance.now();
    if (performance.now() - since < STUCK_MS || reported === skeleton) return;
    reported = skeleton;
    reportedAt = performance.now();
    recheck = true;

    const finished = new Set(
      performance
        .getEntriesByType("resource")
        .map((entry) => (entry as PerformanceResourceTiming).name),
    );
    const flightList = [...flights];
    console.error(
      "[stuck-watchdog]",
      JSON.stringify({
        path: location.pathname + location.search,
        skeletonMs: Math.round(performance.now() - since),
        readyState: document.readyState,
        visibility: document.visibilityState,
        hydratedSkeleton: skeleton.hasAttribute("data-hydrated"),
        suspense: suspenseReport(skeleton),
        noHeaders: flightList
          .filter((flight) => flight.headersAt === null)
          .map(
            (flight) =>
              `${Math.round(performance.now() - flight.start)}ms ${shortUrl(flight.url)}`,
          ),
        unloadedStylesheets: [
          ...document.querySelectorAll<HTMLLinkElement>(
            "link[rel='stylesheet']",
          ),
        ]
          .filter((link) => !link.sheet)
          .map((link) => shortUrl(link.href)),
        unfinishedScripts: [
          ...document.querySelectorAll<HTMLScriptElement>("script[src]"),
        ]
          .filter((script) => !finished.has(script.src))
          .map((script) => shortUrl(script.src)),
        chunks: chunkReport(),
        stream: streamReport(),
        commit: commitReport(),
        serviceWorker: navigator.serviceWorker?.controller?.scriptURL ?? null,
        journal,
      }),
    );
  }, CHECK_MS);
}
