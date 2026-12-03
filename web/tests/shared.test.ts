import { describe, expect, test, vi } from "vitest";
import { createStore } from "@/shared/store";
import { createHold } from "@/shared/use-store";
import { entityMetadata } from "@/shared/site";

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
