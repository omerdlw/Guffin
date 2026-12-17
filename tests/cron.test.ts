import { existsSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { CRON_JOBS, cronRequest } from "../worker/jobs";

describe("cron jobs", () => {
  test("every schedule points at a cron route", () => {
    for (const path of Object.values(CRON_JOBS)) {
      expect(existsSync(`src/app${path}/route.ts`)).toBe(true);
    }
  });

  test("builds a signed POST to the site", () => {
    const request = cronRequest("0 * * * *", "https://guffin.fun", "s3cret");
    expect(request?.method).toBe("POST");
    expect(request?.url).toBe("https://guffin.fun/api/cron/taste");
    expect(request?.headers.get("authorization")).toBe("Bearer s3cret");
  });

  test("ignores an unknown schedule", () => {
    expect(cronRequest("* * * * *", "https://guffin.fun", "s3cret")).toBeNull();
  });
});
