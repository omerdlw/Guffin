import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { CRON_JOBS, dueJobs } from "../scripts/cron-jobs.mjs";

const CRON_DIR = "src/app/api/cron";
const routes = readdirSync(CRON_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => `/api/cron/${entry.name}`);

describe("cron jobs", () => {
  test("every job points at a signed POST route", () => {
    for (const path of Object.values(CRON_JOBS)) {
      const file = `src/app${path}/route.ts`;
      expect(existsSync(file)).toBe(true);
      const source = readFileSync(file, "utf8");
      expect(source).toContain("export const POST");
      expect(source).toContain('caller: "cron"');
    }
  });

  test("every cron route is scheduled", () => {
    expect([...routes].sort()).toEqual(Object.values(CRON_JOBS).sort());
  });

  test("picks the jobs due at a given minute", () => {
    expect(dueJobs(new Date("2026-12-18T03:30:00Z"))).toEqual([
      "/api/cron/prune",
    ]);
    expect(dueJobs(new Date("2026-12-18T03:40:00Z"))).toEqual([
      "/api/cron/home",
    ]);
    expect(dueJobs(new Date("2026-12-18T10:15:00Z"))).toEqual([
      "/api/cron/alerts",
    ]);
    expect(dueJobs(new Date("2026-12-18T10:00:00Z"))).toEqual([
      "/api/cron/home",
      "/api/cron/taste",
    ]);
    expect(dueJobs(new Date("2026-12-18T10:07:00Z"))).toEqual([]);
  });
});
