/**
 * Writes the dev frame log (src/lib/frame-watch.ts) to a file, so a session can
 * be read back whole without copying from the console.
 *
 * `npm run dev` starts it beside Next: each run begins a fresh `frames.log` and
 * keeps the run before as `frames.prev.log`. Both are ignored by git.
 *
 * Each batch is appended by path, so the file stays whole while it is open in an
 * editor, and comes back if it is cleared or deleted mid-run. No request,
 * however it ends, stops the collector; a write that fails says so here.
 */

import { appendFileSync, existsSync, renameSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";

const DEFAULT_PORT = 3999;
const MOST_BYTES = 1_000_000;

/** Starts the collector; resolves to its address, or null if it could not listen. */
export function startFramesCollector({
  port = Number(process.env.FRAMES_PORT) || DEFAULT_PORT,
  file = resolve("frames.log"),
} = {}) {
  if (existsSync(file)) renameSync(file, file.replace(/\.log$/, ".prev.log"));
  let failing = false;
  const append = (text) => {
    try {
      appendFileSync(file, text.endsWith("\n") ? text : `${text}\n`);
      failing = false;
    } catch (error) {
      if (!failing) console.warn(`frames: could not write ${file} (${error})`);
      failing = true;
    }
  };
  append(`# guffin frames, dev server started ${new Date().toISOString()}`);

  const server = createServer((request, response) => {
    request.on("error", () => {});
    response.on("error", () => {});
    response.setHeader("Access-Control-Allow-Origin", "*");
    if (request.method !== "POST") {
      response.writeHead(request.method === "OPTIONS" ? 204 : 405).end();
      return;
    }
    let size = 0;
    const parts = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size <= MOST_BYTES) parts.push(chunk);
    });
    request.on("end", () => {
      const text = Buffer.concat(parts).toString("utf8");
      if (text) append(text);
      if (size > MOST_BYTES)
        append(`# frames: a batch of ${size} bytes was cut at ${MOST_BYTES}`);
      response.writeHead(204).end();
    });
  });
  /* A page may sit for minutes between batches; never time its socket out. */
  server.requestTimeout = 0;
  server.headersTimeout = 0;
  server.on("clientError", (_error, socket) => socket.destroy());

  return new Promise((done) => {
    let listening = false;
    server.on("error", (error) => {
      if (listening) {
        console.warn(`frames: collector error (${error.code ?? error})`);
        return;
      }
      console.warn(
        `frames: could not listen on ${port} (${error.code}); log off`,
      );
      done(null);
    });
    server.listen(port, "127.0.0.1", () => {
      listening = true;
      server.unref();
      console.log(`frames: writing ${file}`);
      done({ close: () => server.close(), url: `http://127.0.0.1:${port}` });
    });
  });
}
