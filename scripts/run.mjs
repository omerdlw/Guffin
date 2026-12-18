#!/usr/bin/env node

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dueJobs } from "./cron-jobs.mjs";

if (existsSync(".env")) process.loadEnvFile(".env");

const [mode = "dev", ...args] = process.argv.slice(2);

function portOf() {
  const at = args.findIndex((arg) => arg === "-p" || arg === "--port");
  return Number(args[at + 1]) || Number(process.env.PORT) || 3000;
}

const origin = `http://127.0.0.1:${portOf()}`;

async function runJob(path) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret)
    return console.warn(`cron: CRON_SECRET missing, skipped ${path}`);
  try {
    const response = await fetch(new URL(path, origin), {
      headers: { authorization: `Bearer ${secret}` },
      method: "POST",
    });
    if (!response.ok) console.warn(`cron: ${path} answered ${response.status}`);
  } catch {
    console.warn(`cron: ${path} unreachable`);
  }
}

function tick() {
  for (const path of dueJobs(new Date())) void runJob(path);
}

setTimeout(
  () => {
    tick();
    setInterval(tick, 60_000);
  },
  60_000 - (Date.now() % 60_000),
);

const next = spawn("next", [mode, ...args], {
  shell: process.platform === "win32",
  stdio: "inherit",
});
next.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => next.kill(signal));
}
