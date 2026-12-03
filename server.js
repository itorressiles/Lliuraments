/**
 * Lliuraments HTTP server.
 *
 * Uses only Node built-in modules (node:http, node:fs, node:path).
 * Exports createServer(dataFile) so tests can start it on an ephemeral port.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

// Absolute path of this module's directory (works on POSIX paths).
const MODULE_DIR = path.dirname(new URL(import.meta.url).pathname);

/**
 * Resolve a URL path to an absolute file path inside `websDir`, or null
 * when the path is empty, has no extension, or escapes the webs/ directory.
 */
function resolveStaticPath(webRoot, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded === "/") {
    return path.resolve(webRoot, "index.html");
  }
  const normalized = path
    .normalize(decoded)
    .replace(/^([/\\])+/, "")
    .replace(/\\/g, "/");
  if (!normalized || !normalized.includes(".")) {
    return null;
  }
  const candidate = path.resolve(webRoot, normalized);
  const relative = path.relative(webRoot, candidate);
  if (relative === "" || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    return null;
  }
  return candidate;
}

/**
 * Create the http.Server. The data file is read from disk on every request
 * (never cached in memory). The server is returned without listen() being
 * called so tests can bind it to port 0.
 */
export function createServer(dataFile) {
  const webRoot = path.resolve(MODULE_DIR, "webs");
  const dataPath = path.resolve(dataFile);

  return http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

    if (pathname === "/api/data") {
      let data;
      try {
        data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
      } catch {
        res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Not found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname.startsWith("/api/")) {
      res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }

    const filePath = resolveStaticPath(webRoot, pathname);
    if (!filePath) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    let body;
    try {
      body = fs.readFileSync(filePath);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(body);
  });
}

// Only start listening when executed directly (not when imported by tests).
const selfPath = new URL(import.meta.url).pathname;
const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === selfPath;

if (isMainModule) {
  const dataFile = path.resolve(MODULE_DIR, "data", "lliuraments.json");
  const port = Number(process.env.PORT) || 3000;
  createServer(dataFile).listen(port, () => {
    console.log(`Lliuraments server listening on http://localhost:${port}`);
  });
}
