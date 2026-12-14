/**
 * Writes the dev frame log (src/lib/frame-watch.ts) to a file, so a session can
 * be read back whole without copying from the console.
 *
 * `npm run dev` starts it beside Next: each run begins a fresh `frames.log` and
 * keeps the run before as `frames.prev.log`. Both are ignored by git.
 */

import { createWriteStream, existsSync, renameSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";

const DEFAULT_PORT = 3999;
const MOST_BYTES = 1_000_000;

/** Starts the collector; resolves to its address, or null if it could not listen. */
export function startFramesCollector({
  port = Number(process.env.FRAMES_PORT) || DEFAULT_PORT,
  file = resolve("frames.log"),
} = {}) {
  const previous = file.replace(/\.log$/, ".prev.log");
  if (existsSync(file)) renameSync(file, previous);
  const out = createWriteStream(file, { flags: "a" });
  out.write(
    `# guffin frames, dev server started ${new Date().toISOString()}\n`,
  );

  const server = createServer((request, response) => {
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
      if (text) out.write(text.endsWith("\n") ? text : `${text}\n`);
      response.writeHead(204).end();
    });
  });

  return new Promise((done) => {
    server.once("error", (error) => {
      console.warn(
        `frames: could not listen on ${port} (${error.code}); log off`,
      );
      out.end();
      done(null);
    });
    server.listen(port, "127.0.0.1", () => {
      server.unref();
      console.log(`frames: writing ${file}`);
      done({ close: () => server.close(), url: `http://127.0.0.1:${port}` });
    });
  });
}
