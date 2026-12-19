import { describe, expect, it } from "vitest";
import {
  getUsernameError,
  normalizeUsername,
  profileLight,
} from "@/social/account/model";
import {
  LINK_LENGTH_MAX,
  normalizeLink,
  profileLink,
} from "@/social/account/links";

const CONSTRAINT = /^[a-z0-9][a-z0-9_-]{1,28}[a-z0-9]$/;

describe("username rule", () => {
  it.each(["t", "ab", "_abc", "abc_", "a".repeat(31), "admin", ""])(
    "refuses %j with a reason",
    (value) => {
      expect(getUsernameError(normalizeUsername(value))).toBeTypeOf("string");
    },
  );

  it.each(["abc", "omer-d", "film_fan_1", "a".repeat(30)])(
    "accepts %j, as the database does",
    (value) => {
      const username = normalizeUsername(value);
      expect(getUsernameError(username)).toBeNull();
      expect(CONSTRAINT.test(username)).toBe(true);
    },
  );

  it("names the length for a single letter", () => {
    expect(getUsernameError("t")).toBe("Usernames need at least 3 characters");
  });

  it("folds what it can into the allowed set", () => {
    expect(normalizeUsername("  Ömer D ")).toBe("omer-d");
  });
});

describe("profile links", () => {
  it.each([
    ["instagram.com/omer", "https://instagram.com/omer"],
    ["  https://x.com/omer ", "https://x.com/omer"],
    ["http://example.com", "http://example.com/"],
  ])("reads %j", (value, url) => {
    expect(normalizeLink(value)).toBe(url);
  });

  it.each([
    "",
    "omer",
    "javascript:alert(1)",
    "javascript://example.com/%0aalert(1)",
    "ftp://example.com",
    "https://user:pass@example.com",
    "http://127.0.0.1",
    `example.com/${"a".repeat(LINK_LENGTH_MAX)}`,
  ])("refuses %j", (value) => {
    expect(normalizeLink(value)).toBeNull();
  });

  it("writes only what the database accepts", () => {
    const url = normalizeLink("example.com/a b");
    expect(url).toMatch(/^https?:\/\/[^\s]{1,200}$/);
  });

  it("knows a site by its host, and nothing that only looks like it", () => {
    expect(profileLink("https://www.instagram.com/omer")?.label).toBe(
      "Instagram",
    );
    expect(profileLink("https://open.spotify.com/user/omer")?.label).toBe(
      "Spotify",
    );
    expect(profileLink("https://notx.com/omer")).toMatchObject({
      label: "notx.com",
      site: false,
    });
  });
});

describe("the profile's light", () => {
  const cover = "https://image.tmdb.org/t/p/original/a.jpg";
  const avatar = "https://image.tmdb.org/t/p/w500/b.jpg";

  it("reads the cover, then the avatar", () => {
    expect(profileLight({ avatarUrl: avatar, backgroundUrl: cover })).toBe(
      "https://image.tmdb.org/t/p/w300/a.jpg",
    );
    expect(profileLight({ avatarUrl: avatar, backgroundUrl: null })).toBe(
      "https://image.tmdb.org/t/p/w300/b.jpg",
    );
  });

  it("skips a picture another site won't let the page read", () => {
    const other = "https://example.com/a.jpg";
    expect(profileLight({ avatarUrl: avatar, backgroundUrl: other })).toBe(
      "https://image.tmdb.org/t/p/w300/b.jpg",
    );
    expect(profileLight({ avatarUrl: null, backgroundUrl: other })).toBeNull();
  });
});
