/**
 * Lliuraments HTTP server.
 *
 * Uses only Node built-in modules (node:http, node:fs, node:path).
 * Exports createServer(dataFile) so tests can start it on an ephemeral port.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {
  addStudent,
  updateStudent,
  deleteStudent,
  addPractice,
  updatePractice,
  deletePractice,
  markDelivery,
  unmarkDelivery,
} from "./webs/lliuraments.js";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

// Request bodies larger than this are rejected with a 400 (server rule).
const MAX_BODY_BYTES = 100 * 1024;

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

// A date (practice due date or delivery date) must be a real calendar date
// written as YYYY-MM-DD.
function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Send a JSON response with the given status code and body object. */
function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

/**
 * Persist the data object: write to a temp file in the same directory, then
 * atomically rename it over the real data file (never cached in memory).
 */
function writeData(dataPath, data) {
  const tmpPath = path.join(
    path.dirname(dataPath),
    `.${path.basename(dataPath)}.${process.pid}.${Date.now()}.tmp`,
  );
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2));
  fs.renameSync(tmpPath, dataPath);
}

/**
 * Accumulate the request body, then invoke `callback(parsedBody)` with the
 * parsed JSON object. A body larger than MAX_BODY_BYTES or that is not a JSON
 * object is answered with a 400 and `callback` is never called.
 */
function readJsonBody(req, res, callback) {
  const chunks = [];
  let size = 0;
  let aborted = false;

  req.on("data", (chunk) => {
    if (aborted) {
      return;
    }
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      aborted = true;
      sendJson(res, 400, { error: "Payload too large" });
      req.resume(); // drain the rest of the oversized body
      return;
    }
    chunks.push(chunk);
  });

  req.on("end", () => {
    if (aborted) {
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      sendJson(res, 400, { error: "Malformed JSON" });
      return;
    }
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      sendJson(res, 400, { error: "Invalid body" });
      return;
    }
    callback(parsed);
  });
}

/**
 * Create the http.Server. The data file is read from disk on every request
 * (never cached in memory). The server is returned without listen() being
 * called so tests can bind it to an ephemeral port.
 */
export function createServer(dataFile) {
  const webRoot = path.resolve(MODULE_DIR, "webs");
  const dataPath = path.resolve(dataFile);

  return http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

    // Read-only data endpoint.
    if (req.method === "GET" && pathname === "/api/data") {
      let data;
      try {
        data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
      } catch {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      sendJson(res, 200, data);
      return;
    }

    // Student mutations. Each re-reads the file, applies a pure helper from
    // lliuraments.js, persists the result and echoes the updated data back.
    const studentMatch = pathname.match(/^\/api\/students(?:\/(\d+))?$/);
    if (studentMatch) {
      const id = studentMatch[1] === undefined ? null : Number(studentMatch[1]);

      if (req.method === "POST" && id === null) {
        readJsonBody(req, res, (body) => {
          const name = typeof body.name === "string" ? body.name.trim() : "";
          if (!name) {
            sendJson(res, 400, { error: "Name is required" });
            return;
          }
          const group = typeof body.group === "string" ? body.group.trim() : "";
          const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
          const updated = addStudent(data, { name, group });
          writeData(dataPath, updated);
          sendJson(res, 200, updated);
        });
        return;
      }

      if (req.method === "PUT" && id !== null) {
        readJsonBody(req, res, (body) => {
          const name = typeof body.name === "string" ? body.name.trim() : "";
          if (!name) {
            sendJson(res, 400, { error: "Name is required" });
            return;
          }
          const group = typeof body.group === "string" ? body.group.trim() : "";
          const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
          const updated = updateStudent(data, id, { name, group });
          if (updated === data) {
            sendJson(res, 404, { error: "Not found" });
            return;
          }
          writeData(dataPath, updated);
          sendJson(res, 200, updated);
        });
        return;
      }

      if (req.method === "DELETE" && id !== null) {
        let data;
        try {
          data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
        } catch {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const updated = deleteStudent(data, id);
        if (updated === data) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        writeData(dataPath, updated);
        sendJson(res, 200, updated);
        return;
      }

      // Any other method on a /api/students* path is an unknown route.
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    // Practice mutations. Each re-reads the file, applies a pure helper from
    // lliuraments.js, persists the result and echoes the updated data back.
    const practiceMatch = pathname.match(/^\/api\/practices(?:\/(\d+))?$/);
    if (practiceMatch) {
      const id = practiceMatch[1] === undefined ? null : Number(practiceMatch[1]);

      if (req.method === "POST" && id === null) {
        readJsonBody(req, res, (body) => {
          const title = typeof body.title === "string" ? body.title.trim() : "";
          const dueDate =
            typeof body.dueDate === "string" ? body.dueDate.trim() : "";
          if (!title) {
            sendJson(res, 400, { error: "Title is required" });
            return;
          }
          if (!isValidDate(dueDate)) {
            sendJson(res, 400, { error: "Due date is required" });
            return;
          }
          const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
          const updated = addPractice(data, { title, dueDate });
          writeData(dataPath, updated);
          sendJson(res, 200, updated);
        });
        return;
      }

      if (req.method === "PUT" && id !== null) {
        readJsonBody(req, res, (body) => {
          const title = typeof body.title === "string" ? body.title.trim() : "";
          const dueDate =
            typeof body.dueDate === "string" ? body.dueDate.trim() : "";
          if (!title) {
            sendJson(res, 400, { error: "Title is required" });
            return;
          }
          if (!isValidDate(dueDate)) {
            sendJson(res, 400, { error: "Due date is required" });
            return;
          }
          const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
          const updated = updatePractice(data, id, { title, dueDate });
          if (updated === data) {
            sendJson(res, 404, { error: "Not found" });
            return;
          }
          writeData(dataPath, updated);
          sendJson(res, 200, updated);
        });
        return;
      }

      if (req.method === "DELETE" && id !== null) {
        let data;
        try {
          data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
        } catch {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const updated = deletePractice(data, id);
        if (updated === data) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        writeData(dataPath, updated);
        sendJson(res, 200, updated);
        return;
      }

      // Any other method on a /api/practices* path is an unknown route.
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    // Delivery mutation: mark (or replace) the delivery for a student/practice
    // pair. Re-reads the file, applies the pure helper from lliuraments.js,
    // persists the result and echoes the updated data back.
    if (pathname === "/api/deliveries") {
      if (req.method === "PUT") {
        readJsonBody(req, res, (body) => {
          const { studentId, practiceId } = body;
          const date = typeof body.date === "string" ? body.date.trim() : "";
          if (studentId === undefined || practiceId === undefined) {
            sendJson(res, 400, { error: "studentId and practiceId are required" });
            return;
          }
          if (!isValidDate(date)) {
            sendJson(res, 400, { error: "Delivery date is required" });
            return;
          }
          let data;
          try {
            data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
          } catch {
            sendJson(res, 404, { error: "Not found" });
            return;
          }
          if (
            !data.students.some((student) => student.id === studentId) ||
            !data.practices.some((practice) => practice.id === practiceId)
          ) {
            sendJson(res, 404, { error: "Not found" });
            return;
          }
          const updated = markDelivery(data, { studentId, practiceId, date });
          writeData(dataPath, updated);
          sendJson(res, 200, updated);
        });
        return;
      }

      // Any other method on /api/deliveries is an unknown route.
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    // Delivery mutation: unmark (remove) the delivery of one student/practice
    // pair, the only way to unlock a locked cell. The two numeric ids are
    // parsed from the path. Re-reads the file, applies the pure helper from
    // lliuraments.js, persists the result and echoes the updated data back;
    // a pair without a delivery answers 404 with a JSON error.
    const deliveryDeleteMatch = pathname.match(
      /^\/api\/deliveries\/(\d+)\/(\d+)$/,
    );
    if (deliveryDeleteMatch) {
      if (req.method === "DELETE") {
        const studentId = Number(deliveryDeleteMatch[1]);
        const practiceId = Number(deliveryDeleteMatch[2]);
        let data;
        try {
          data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
        } catch {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const updated = unmarkDelivery(data, { studentId, practiceId });
        if (updated === data) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        writeData(dataPath, updated);
        sendJson(res, 200, updated);
        return;
      }

      // Any other method on /api/deliveries/{studentId}/{practiceId} is an
      // unknown route.
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    if (pathname.startsWith("/api/")) {
      sendJson(res, 404, { error: "Not found" });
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
