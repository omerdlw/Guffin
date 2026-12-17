#!/usr/bin/env node

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { startFramesCollector } from "./frames-collector.mjs";

const MAILPIT_UI = 8025;

if (existsSync(".env")) process.loadEnvFile(".env");

function localSmtp() {
  try {
    const url = new URL(process.env.SMTP_URL ?? "");
    if (!["localhost", "127.0.0.1", "::1"].includes(url.hostname)) return null;
    return { host: url.hostname, port: Number(url.port) || 1025 };
  } catch {
    return null;
  }
}

function listening(host, port) {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

const children = [];

async function startMailpit() {
  const smtp = localSmtp();
  if (!smtp) return;
  if (await listening(smtp.host, smtp.port)) {
    console.log(`mailpit: ${smtp.host}:${smtp.port} already listening`);
    return;
  }
  if (spawnSync("mailpit", ["version"], { stdio: "ignore" }).error) {
    console.warn("mailpit: not installed (brew install mailpit); email off");
    return;
  }
  const mailpit = spawn(
    "mailpit",
    [
      "--smtp",
      `${smtp.host}:${smtp.port}`,
      "--listen",
      `127.0.0.1:${MAILPIT_UI}`,
      "--quiet",
    ],
    { stdio: "inherit" },
  );
  children.push(mailpit);
  console.log(`mailpit: inbox http://localhost:${MAILPIT_UI}`);
}

function stop(code) {
  for (const child of children) if (!child.killed) child.kill("SIGTERM");
  process.exit(code);
}

await startMailpit();

const frames = await startFramesCollector();

const next = spawn("next", ["dev", ...process.argv.slice(2)], {
  env: frames
    ? { ...process.env, NEXT_PUBLIC_FRAMES_URL: frames.url }
    : process.env,
  shell: process.platform === "win32",
  stdio: "inherit",
});
children.push(next);
next.on("exit", (code) => stop(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
