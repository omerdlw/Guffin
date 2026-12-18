export const CRON_JOBS = {
  "*/20 * * * *": "/api/cron/home",
  "0 * * * *": "/api/cron/taste",
  "30 3 * * *": "/api/cron/prune",
  "15 * * * *": "/api/cron/alerts",
};

function matches(field, value) {
  return field.split(",").some((part) => {
    const [range, step] = part.split("/");
    if (range === "*") return value % Number(step ?? 1) === 0;
    return Number(range) === value;
  });
}

export function dueJobs(now) {
  const time = [
    now.getUTCMinutes(),
    now.getUTCHours(),
    now.getUTCDate(),
    now.getUTCMonth() + 1,
    now.getUTCDay(),
  ];
  return Object.entries(CRON_JOBS)
    .filter(([schedule]) =>
      schedule.split(" ").every((field, i) => matches(field, time[i])),
    )
    .map(([, path]) => path);
}
