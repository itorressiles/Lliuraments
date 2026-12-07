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

test("POST /api/students with a valid body returns 200 and the updated data", async () => {
  const response = await fetch(`${baseUrl()}/api/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Marie Curie", group: "2C" }),
  });
  assert.strictEqual(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);

  const data = await response.json();
  const added = data.students.find((s) => s.name === "Marie Curie");
  assert.ok(added, "the new student is present in the response");
  // Auto-increment id: the seed data uses ids 1-5, so the new student is 6.
  assert.strictEqual(added.id, 6);
  assert.strictEqual(added.group, "2C");
  assert.strictEqual(data.students.length, 6);
});

test("POST /api/students with an empty name returns 400", async () => {
  const response = await fetch(`${baseUrl()}/api/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "", group: "2A" }),
  });
  assert.strictEqual(response.status, 400);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
});

test("PUT /api/students/999 (unknown id) returns 404 with a JSON error", async () => {
  const response = await fetch(`${baseUrl()}/api/students/999`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Nobody", group: "2A" }),
  });
  assert.strictEqual(response.status, 404);
  assert.deepStrictEqual(await response.json(), { error: "Not found" });
});

test("DELETE /api/students/{id} removes the student and their deliveries", async () => {
  // Student 1 (Ada Lovelace) has three deliveries in the seed data.
  const before = await (await fetch(`${baseUrl()}/api/data`)).json();
  assert.strictEqual(before.deliveries.filter((d) => d.studentId === 1).length, 3);

  const response = await fetch(`${baseUrl()}/api/students/1`, {
    method: "DELETE",
  });
  assert.strictEqual(response.status, 200);

  const data = await response.json();
  assert.ok(!data.students.some((s) => s.id === 1), "student 1 is removed");
  assert.ok(
    !data.deliveries.some((d) => d.studentId === 1),
    "student 1's deliveries are cascade-deleted",
  );
  // The other students' deliveries are untouched (10 total - 3 for student 1).
  assert.strictEqual(data.deliveries.length, 7);
});

test("POST /api/practices with a valid body returns 200 and the updated data", async () => {
  const response = await fetch(`${baseUrl()}/api/practices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Project 4: Extras", dueDate: "2027-01-15" }),
  });
  assert.strictEqual(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);

  const data = await response.json();
  const added = data.practices.find((p) => p.title === "Project 4: Extras");
  assert.ok(added, "the new practice is present in the response");
  // Auto-increment id: the seed data uses ids 1-3, so the new practice is 4.
  assert.strictEqual(added.id, 4);
  assert.strictEqual(added.dueDate, "2027-01-15");
  assert.strictEqual(data.practices.length, 4);
});

test("POST /api/practices with an empty title returns 400", async () => {
  const response = await fetch(`${baseUrl()}/api/practices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "", dueDate: "2027-01-15" }),
  });
  assert.strictEqual(response.status, 400);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
});

test("POST /api/practices with an invalid dueDate returns 400", async () => {
  const response = await fetch(`${baseUrl()}/api/practices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Bad date", dueDate: "15/01/2027" }),
  });
  assert.strictEqual(response.status, 400);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
});

test("PUT /api/practices/999 (unknown id) returns 404 with a JSON error", async () => {
  const response = await fetch(`${baseUrl()}/api/practices/999`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Nobody", dueDate: "2027-01-15" }),
  });
  assert.strictEqual(response.status, 404);
  assert.deepStrictEqual(await response.json(), { error: "Not found" });
});

test("DELETE /api/practices/{id} removes the practice and its deliveries", async () => {
  // Practice 1 (Project 1) has four deliveries in the seed data.
  const before = await (await fetch(`${baseUrl()}/api/data`)).json();
  assert.strictEqual(
    before.deliveries.filter((d) => d.practiceId === 1).length,
    4,
  );

  const response = await fetch(`${baseUrl()}/api/practices/1`, {
    method: "DELETE",
  });
  assert.strictEqual(response.status, 200);

  const data = await response.json();
  assert.ok(!data.practices.some((p) => p.id === 1), "practice 1 is removed");
  assert.ok(
    !data.deliveries.some((d) => d.practiceId === 1),
    "practice 1's deliveries are cascade-deleted",
  );
  // The other practices' deliveries are untouched (10 total - 4 for practice 1).
  assert.strictEqual(data.deliveries.length, 6);
});

test("PUT /api/deliveries with a new pair returns 200 and adds the delivery", async () => {
  // Student 2 (Alan Turing) has no delivery for practice 3 in the seed data.
  const response = await fetch(`${baseUrl()}/api/deliveries`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId: 2, practiceId: 3, date: "2026-12-01" }),
  });
  assert.strictEqual(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);

  const data = await response.json();
  const added = data.deliveries.find(
    (d) => d.studentId === 2 && d.practiceId === 3,
  );
  assert.ok(added, "the new pair is present in the response");
  assert.strictEqual(added.date, "2026-12-01");
  // The seed data has 10 deliveries; the new pair brings the total to 11.
  assert.strictEqual(data.deliveries.length, 11);
});

test("PUT /api/deliveries with an existing pair replaces its date", async () => {
  // Student 1 already delivered practice 1 on 2026-10-12 in the seed data.
  const response = await fetch(`${baseUrl()}/api/deliveries`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId: 1, practiceId: 1, date: "2026-10-25" }),
  });
  assert.strictEqual(response.status, 200);

  const data = await response.json();
  const pair = data.deliveries.filter(
    (d) => d.studentId === 1 && d.practiceId === 1,
  );
  // The date is replaced and the pair is not duplicated.
  assert.strictEqual(pair.length, 1);
  assert.strictEqual(pair[0].date, "2026-10-25");
  assert.strictEqual(data.deliveries.length, 10);
});

test("PUT /api/deliveries with a missing date returns 400", async () => {
  const response = await fetch(`${baseUrl()}/api/deliveries`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId: 1, practiceId: 1 }),
  });
  assert.strictEqual(response.status, 400);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
});

test("PUT /api/deliveries with a malformed date returns 400", async () => {
  for (const date of ["2026/05/03", "not-a-date"]) {
    const response = await fetch(`${baseUrl()}/api/deliveries`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: 1, practiceId: 1, date }),
    });
    assert.strictEqual(response.status, 400);
    assert.match(response.headers.get("content-type"), /application\/json/);
    const body = await response.json();
    assert.strictEqual(typeof body.error, "string");
  }
});

test("PUT /api/deliveries with an unknown studentId returns 404", async () => {
  const response = await fetch(`${baseUrl()}/api/deliveries`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId: 999, practiceId: 1, date: "2026-10-12" }),
  });
  assert.strictEqual(response.status, 404);
  assert.deepStrictEqual(await response.json(), { error: "Not found" });
});

test("PUT /api/deliveries with an unknown practiceId returns 404", async () => {
  const response = await fetch(`${baseUrl()}/api/deliveries`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId: 1, practiceId: 999, date: "2026-10-12" }),
  });
  assert.strictEqual(response.status, 404);
  assert.deepStrictEqual(await response.json(), { error: "Not found" });
});

test("DELETE /api/deliveries/{studentId}/{practiceId} removes the delivery of an existing pair", async () => {
  // Student 1 (Ada Lovelace) delivered practice 1 on 2026-10-12 in the seed
  // data: the (1, 1) pair exists and can be unmarked.
  const response = await fetch(`${baseUrl()}/api/deliveries/1/1`, {
    method: "DELETE",
  });
  assert.strictEqual(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);

  const data = await response.json();
  assert.ok(
    !data.deliveries.some((d) => d.studentId === 1 && d.practiceId === 1),
    "the (1, 1) pair is removed from the response",
  );
  // The full updated data object comes back: the other nine deliveries stay,
  // and the practices and students lists are untouched.
  assert.strictEqual(data.deliveries.length, 9);
  assert.strictEqual(data.practices.length, 3);
  assert.strictEqual(data.students.length, 5);
});

test("DELETE /api/deliveries/{studentId}/{practiceId} returns 404 for a pair without a delivery", async () => {
  // Student 2 (Alan Turing) has no delivery for practice 3 in the seed data.
  const response = await fetch(`${baseUrl()}/api/deliveries/2/3`, {
    method: "DELETE",
  });
  assert.strictEqual(response.status, 404);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
});
