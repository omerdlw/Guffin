import { describe, expect, test } from "vitest";
import {
  getReplyValidationError,
  REPLY_MAX_LENGTH,
  splitMentions,
} from "@/social/reviews/model";

describe("splitMentions", () => {
  test("turns @names into mentions and keeps the text around them", () => {
    expect(splitMentions("Ask @eren and @Fatma.")).toEqual([
      "Ask ",
      { username: "eren" },
      " and ",
      { username: "fatma" },
      ".",
    ]);
  });

  test("reads a mention at the very start", () => {
    expect(splitMentions("@dana you were right")).toEqual([
      { username: "dana" },
      " you were right",
    ]);
  });

  test("leaves emails, short names and names that run on alone", () => {
    for (const text of ["mail a@eren.com", "hi @ab", "@eren_", "@@eren"]) {
      expect(splitMentions(text)).toEqual([text]);
    }
  });

  test("returns nothing for empty text", () => {
    expect(splitMentions("")).toEqual([]);
  });
});

describe("getReplyValidationError", () => {
  test("wants some text, up to the limit", () => {
    expect(getReplyValidationError("   ")).toBe("Write a reply first");
    expect(getReplyValidationError("Agreed")).toBeNull();
    expect(getReplyValidationError("x".repeat(REPLY_MAX_LENGTH))).toBeNull();
    expect(getReplyValidationError("x".repeat(REPLY_MAX_LENGTH + 1))).toBe(
      `Replies can be up to ${REPLY_MAX_LENGTH} characters`,
    );
  });
});
