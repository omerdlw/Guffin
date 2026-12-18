export const CRON_JOBS = {
  "*/20 * * * *": "/api/cron/home",
  "0 * * * *": "/api/cron/taste",
  "30 3 * * *": "/api/cron/prune",
  "15 * * * *": "/api/cron/alerts",
} as const satisfies Record<string, `/api/cron/${string}`>;

export type CronSchedule = keyof typeof CRON_JOBS;

export function cronRequest(
  schedule: string,
  site: string,
  secret: string,
): Request | null {
  const path = CRON_JOBS[schedule as CronSchedule];
  if (!path) return null;
  return new Request(new URL(path, site), {
    headers: { authorization: `Bearer ${secret}` },
    method: "POST",
  });
}
