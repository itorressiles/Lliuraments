/**
 * Unit tests for the pure domain logic in webs/lliuraments.js.
 */
import { test } from "node:test";
import assert from "node:assert";
import {
  getStatus,
  getStudentCounts,
  getPracticeSummary,
} from "../webs/lliuraments.js";

const practice = { id: 1, title: "P1", dueDate: "2026-10-15" };

test("getStatus returns pending when there is no delivery", () => {
  assert.strictEqual(getStatus(null, practice), "pending");
  assert.strictEqual(getStatus(undefined, practice), "pending");
});

test("getStatus returns delivered when the date is on or before the due date", () => {
  assert.strictEqual(getStatus({ date: "2026-10-12" }, practice), "delivered");
  // Boundary: delivering exactly on the due date counts as delivered.
  assert.strictEqual(getStatus({ date: "2026-10-15" }, practice), "delivered");
});

test("getStatus returns late when the date is after the due date", () => {
  // Boundary: one day after the due date already counts as late.
  assert.strictEqual(getStatus({ date: "2026-10-16" }, practice), "late");
  assert.strictEqual(getStatus({ date: "2026-11-01" }, practice), "late");
});

test("getStudentCounts counts delivered, late and pending across practices", () => {
  const practices = [
    { id: 1, dueDate: "2026-10-15" },
    { id: 2, dueDate: "2026-11-10" },
    { id: 3, dueDate: "2026-12-15" },
  ];
  const deliveries = [
    { studentId: 1, practiceId: 1, date: "2026-10-12" }, // delivered
    { studentId: 1, practiceId: 2, date: "2026-11-14" }, // late
    // student 1 has no delivery for practice 3 -> pending
    { studentId: 2, practiceId: 1, date: "2026-10-18" },
  ];

  assert.deepStrictEqual(getStudentCounts(1, practices, deliveries), {
    delivered: 1,
    late: 1,
    pending: 1,
  });
  // A student with a single late delivery and no others.
  assert.deepStrictEqual(getStudentCounts(2, practices, deliveries), {
    delivered: 0,
    late: 1,
    pending: 2,
  });
});

test("getPracticeSummary returns delivered, total, percent and daysRemaining", () => {
  const students = [
    { id: 1, name: "Ada" },
    { id: 2, name: "Alan" },
    { id: 3, name: "Grace" },
    { id: 4, name: "Linus" },
  ];
  const deliveries = [
    { studentId: 1, practiceId: 7, date: "2026-10-12" },
    { studentId: 2, practiceId: 7, date: "2026-11-14" },
  ];
  const p7 = { id: 7, title: "P7", dueDate: "2026-10-15" };

  // 2 of 4 students delivered -> 50%, with a fixed reference date the
  // remaining days are deterministic (15 - 1 = 14 days from 01/10/2026).
  assert.deepStrictEqual(
    getPracticeSummary(p7, students, deliveries, new Date(2026, 9, 1)),
    { delivered: 2, total: 4, percent: 50, daysRemaining: 14 },
  );

  // A past due date yields negative daysRemaining (overdue).
  assert.deepStrictEqual(
    getPracticeSummary(p7, students, deliveries, new Date(2026, 10, 1)),
    { delivered: 2, total: 4, percent: 50, daysRemaining: -17 },
  );

  // A due date of today is neither early nor overdue.
  assert.deepStrictEqual(
    getPracticeSummary(p7, students, deliveries, new Date(2026, 9, 15)),
    { delivered: 2, total: 4, percent: 50, daysRemaining: 0 },
  );

  // Percent floors: 1 of 3 delivered -> 33%.
  const three = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepStrictEqual(
    getPracticeSummary(p7, three, [{ studentId: 1, practiceId: 7, date: "2026-10-12" }], new Date(2026, 9, 1)),
    { delivered: 1, total: 3, percent: 33, daysRemaining: 14 },
  );
});
