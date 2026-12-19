import { describe, expect, test, vi } from "vitest";
import { createHold } from "@omerdlw/base-framework/hooks";
import { describeUserAgent } from "@/lib/device";
import { createStore } from "@/lib/store";
import { entityMetadata } from "@/lib/site";
import { tmdbFit, tmdbImagePathOf, tmdbUrlSrcSet } from "@/lib/tmdb";

describe("createStore", () => {
  test("reads lazily and notifies on change only", () => {
    const init = vi.fn(() => 1);
    const store = createStore(init);
    expect(init).not.toHaveBeenCalled();
    const heard = vi.fn();
    store.subscribe(heard);
    expect(store.get()).toBe(1);
    store.set(1);
    expect(heard).not.toHaveBeenCalled();
    store.set((value) => value + 1);
    expect(store.get()).toBe(2);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  test("server value is the initial one unless given", () => {
    expect(createStore(3).server).toBe(3);
    expect(createStore(() => 3, { server: null }).server).toBeNull();
  });

  test("watch runs while anyone listens", () => {
    const stop = vi.fn();
    const watch = vi.fn(() => stop);
    const store = createStore(0, { watch });
    const first = store.subscribe(() => {});
    const second = store.subscribe(() => {});
    expect(watch).toHaveBeenCalledTimes(1);
    first();
    expect(stop).not.toHaveBeenCalled();
    second();
    expect(stop).toHaveBeenCalledTimes(1);
    store.subscribe(() => {});
    expect(watch).toHaveBeenCalledTimes(2);
  });
});

describe("createHold", () => {
  test("starts released", () => {
    expect(createHold().held()).toBe(false);
  });
});

describe("entityMetadata", () => {
  const props = (id: string) => ({ params: Promise.resolve({ id }) });
  const metadata = entityMetadata<{ name: string }>({
    label: "Thing",
    parse: (raw) => (/^\d+$/.test(raw) ? Number(raw) : null),
    read: async (id) =>
      id === 1
        ? { data: { name: "One" }, success: true as const }
        : { success: false as const },
    share: (thing) => ({
      description: "About",
      image: null,
      title: thing.name,
    }),
  });

  test("shares a found entity", async () => {
    const result = await metadata(props("1"));
    expect(result.title).toBe("One");
    expect(result.description).toBe("About");
  });

  test("falls back to the label for a bad or missing id", async () => {
    expect((await metadata(props("x"))).title).toMatch(/^Thing · /);
    expect((await metadata(props("2"))).title).toMatch(/^Thing · /);
  });
});

describe("tmdbFit", () => {
  const base = "https://image.tmdb.org/t/p";

  test("picks the smallest size that covers the width", () => {
    expect(tmdbFit("backdrop", `${base}/original/a.jpg`, 700)).toBe(
      `${base}/w780/a.jpg`,
    );
    expect(tmdbFit("backdrop", `${base}/original/a.jpg`, 1100)).toBe(
      `${base}/w1280/a.jpg`,
    );
    expect(tmdbFit("poster", `${base}/w92/b.png`, 400)).toBe(
      `${base}/w500/b.png`,
    );
  });

  test("falls back to the original past the largest size", () => {
    expect(tmdbFit("backdrop", `${base}/w300/a.jpg`, 2400)).toBe(
      `${base}/original/a.jpg`,
    );
  });

  test("leaves other addresses alone", () => {
    const own = "https://example.com/me.jpg";
    expect(tmdbFit("backdrop", own, 300)).toBe(own);
    expect(tmdbImagePathOf(`${base}/original/a.jpg?gl`)).toBeNull();
    expect(tmdbUrlSrcSet("poster", own, ["w342"])).toBeNull();
  });

  test("builds a srcset from a full address", () => {
    expect(
      tmdbUrlSrcSet("backdrop", `${base}/original/a.jpg`, ["w780", "w1280"]),
    ).toBe(`${base}/w780/a.jpg 780w, ${base}/w1280/a.jpg 1280w`);
  });
});

describe("describeUserAgent", () => {
  test("names the browser and the device", () => {
    expect(
      describeUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toEqual({ browser: "Safari", device: "iPhone", kind: "mobile" });
  });
});
