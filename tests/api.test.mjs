/**
 * Integration tests for server.js. Each test starts a fresh server on an
 * ephemeral port (port 0) with a temporary copy of the data file, so the
 * real data/lliuraments.json is never touched.
 */
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "../server.js";

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA_FILE = path.join(REPO_ROOT, "data", "lliuraments.json");

let tmpDir;
let tmpDataFile;
let server;

beforeEach(async () => {
  // Work with a temporary copy of the data file, never the original.
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lliuraments-test-"));
  tmpDataFile = path.join(tmpDir, "lliuraments.json");
  fs.copyFileSync(DATA_FILE, tmpDataFile);
  server = createServer(tmpDataFile);
  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function baseUrl() {
  return `http://127.0.0.1:${server.address().port}`;
}

test("GET /api/data returns 200 with the full data object", async () => {
  const response = await fetch(`${baseUrl()}/api/data`, { cache: "no-store" });
  assert.strictEqual(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);

  const data = await response.json();
  assert.ok(Array.isArray(data.practices));
  assert.ok(Array.isArray(data.students));
  assert.ok(Array.isArray(data.deliveries));
  assert.strictEqual(data.practices.length, 3);
  assert.strictEqual(data.students.length, 5);
  assert.strictEqual(data.deliveries.length, 10);
});

test("GET /api/data re-reads the data file on every request", async () => {
  const first = await (await fetch(`${baseUrl()}/api/data`)).json();
  assert.strictEqual(first.students.length, 5);

  // Mutate the temporary copy only; the server must not cache the file.
  const modified = JSON.parse(fs.readFileSync(tmpDataFile, "utf8"));
  modified.students.push({ id: 99, name: "Test Student", group: "99X" });
  fs.writeFileSync(tmpDataFile, JSON.stringify(modified));

  const second = await (await fetch(`${baseUrl()}/api/data`)).json();
  assert.strictEqual(second.students.length, 6);
});

test("unknown /api/* routes return 404 with a JSON error body", async () => {
  const response = await fetch(`${baseUrl()}/api/unknown`);
  assert.strictEqual(response.status, 404);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepStrictEqual(await response.json(), { error: "Not found" });
});

test("GET / serves index.html and assets get the right content type", async () => {
  const root = await fetch(`${baseUrl()}/`);
  assert.strictEqual(root.status, 200);
  assert.match(root.headers.get("content-type"), /text\/html/);
  assert.match(await root.text(), /Lliuraments/);

  const css = await fetch(`${baseUrl()}/styles.css`);
  assert.strictEqual(css.status, 200);
  assert.match(css.headers.get("content-type"), /text\/css/);

  const main = await fetch(`${baseUrl()}/main.js`);
  assert.strictEqual(main.status, 200);
  assert.match(main.headers.get("content-type"), /text\/javascript/);
});

test("path traversal outside webs/ is rejected with 404", async () => {
  const response = await fetch(`${baseUrl()}/../package.json`);
  assert.strictEqual(response.status, 404);

  const encoded = await fetch(`${baseUrl()}/..%2f..%2fdata%2flliuraments.json`);
  assert.strictEqual(encoded.status, 404);
});
