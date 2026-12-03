import { describe, expect, it } from "vitest";
import { getUsernameError, normalizeUsername } from "@/features/account/model";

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
