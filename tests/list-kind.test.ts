import { describe, expect, it } from "vitest";
import { countTitles, LIST_KINDS, readListKind } from "@/social/lists/model";

describe("list kinds", () => {
  it("counts titles in the kind's own noun", () => {
    expect(countTitles(1, "movie")).toBe("1 film");
    expect(countTitles(3, "movie")).toBe("3 films");
    expect(countTitles(1, "series")).toBe("1 series");
    expect(countTitles(1200, "series")).toBe("1,200 series");
  });

  it("reads anything but 'series' as a film list", () => {
    expect(readListKind("series")).toBe("series");
    expect(readListKind("movie")).toBe("movie");
    expect(readListKind(undefined)).toBe("movie");
    expect(readListKind("tv")).toBe("movie");
  });

  it("links a title to its own kind's page", () => {
    expect(LIST_KINDS.movie.href(603)).toBe("/movie/603");
    expect(LIST_KINDS.series.href(1396)).toBe("/series/1396");
  });
});
