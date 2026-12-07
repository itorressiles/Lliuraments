/**
 * Unit tests for the pure domain logic in webs/lliuraments.js.
 */
import { test } from "node:test";
import assert from "node:assert";
import {
  getStatus,
  getStudentCounts,
  getPracticeSummary,
  daysText,
  addStudent,
  updateStudent,
  deleteStudent,
  addPractice,
  updatePractice,
  deletePractice,
  markDelivery,
  unmarkDelivery,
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

test("daysText returns the Catalan phrase for the days left until the due date", () => {
  // Due today.
  assert.strictEqual(daysText(0), "lliurament avui");
  // One day left.
  assert.strictEqual(daysText(1), "queda 1 dia");
  // More than one day left.
  assert.strictEqual(daysText(2), "queden 2 dies");
  assert.strictEqual(daysText(14), "queden 14 dies");
  // One day overdue.
  assert.strictEqual(daysText(-1), "en retard 1 dia");
  // More than one day overdue.
  assert.strictEqual(daysText(-2), "en retard 2 dies");
  assert.strictEqual(daysText(-17), "en retard 17 dies");
});

test("addStudent appends a student with the next id and does not mutate the input", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [
      { id: 1, name: "Ada", group: "2A" },
      { id: 7, name: "Alan", group: "2B" },
    ],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  const before = structuredClone(data);

  const result = addStudent(data, { name: "Grace", group: "2A" });

  // The new student gets max existing id + 1 (7 -> 8).
  assert.deepStrictEqual(result.students[result.students.length - 1], {
    id: 8,
    name: "Grace",
    group: "2A",
  });
  // A new object is returned and the input is left untouched.
  assert.notStrictEqual(result, data);
  assert.deepStrictEqual(data, before);
});

test("updateStudent changes only the student with the matching id", () => {
  const data = {
    practices: [],
    students: [
      { id: 1, name: "Ada", group: "2A" },
      { id: 2, name: "Alan", group: "2B" },
    ],
    deliveries: [],
  };

  const result = updateStudent(data, 1, { name: "Ada L.", group: "2C" });

  assert.deepStrictEqual(result.students, [
    { id: 1, name: "Ada L.", group: "2C" },
    { id: 2, name: "Alan", group: "2B" },
  ]);
  // The input object is not mutated.
  assert.strictEqual(data.students[0].name, "Ada");
});

test("updateStudent returns the same data object when the id is unknown", () => {
  const data = {
    practices: [],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [],
  };
  assert.strictEqual(updateStudent(data, 999, { name: "X", group: "Y" }), data);
});

test("deleteStudent removes the student and cascades their deliveries", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [
      { id: 1, name: "Ada", group: "2A" },
      { id: 2, name: "Alan", group: "2B" },
    ],
    deliveries: [
      { studentId: 1, practiceId: 1, date: "2026-10-12" },
      { studentId: 2, practiceId: 1, date: "2026-10-14" },
    ],
  };

  const result = deleteStudent(data, 1);

  // Student 1 and every delivery with studentId 1 are gone; student 2's stays.
  assert.deepStrictEqual(result.students, [{ id: 2, name: "Alan", group: "2B" }]);
  assert.deepStrictEqual(result.deliveries, [
    { studentId: 2, practiceId: 1, date: "2026-10-14" },
  ]);
});

test("deleteStudent returns the same data object when the id is unknown", () => {
  const data = {
    practices: [],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  assert.strictEqual(deleteStudent(data, 999), data);
});

test("addPractice appends a practice with the next id and does not mutate the input", () => {
  const data = {
    practices: [
      { id: 1, title: "P1", dueDate: "2026-10-15" },
      { id: 7, title: "P7", dueDate: "2026-11-10" },
    ],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  const before = structuredClone(data);

  const result = addPractice(data, { title: "P8", dueDate: "2026-12-01" });

  // The new practice gets max existing id + 1 (7 -> 8).
  assert.deepStrictEqual(result.practices[result.practices.length - 1], {
    id: 8,
    title: "P8",
    dueDate: "2026-12-01",
  });
  // A new object is returned and the input is left untouched.
  assert.notStrictEqual(result, data);
  assert.deepStrictEqual(data, before);
});

test("updatePractice changes only the practice with the matching id", () => {
  const data = {
    practices: [
      { id: 1, title: "P1", dueDate: "2026-10-15" },
      { id: 2, title: "P2", dueDate: "2026-11-10" },
    ],
    students: [],
    deliveries: [],
  };

  const result = updatePractice(data, 1, { title: "P1 renamed", dueDate: "2026-10-20" });

  assert.deepStrictEqual(result.practices, [
    { id: 1, title: "P1 renamed", dueDate: "2026-10-20" },
    { id: 2, title: "P2", dueDate: "2026-11-10" },
  ]);
  // The input object is not mutated.
  assert.strictEqual(data.practices[0].title, "P1");
});

test("updatePractice returns the same data object when the id is unknown", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [],
    deliveries: [],
  };
  assert.strictEqual(
    updatePractice(data, 999, { title: "X", dueDate: "2026-10-20" }),
    data,
  );
});

test("deletePractice removes the practice and cascades its deliveries", () => {
  const data = {
    practices: [
      { id: 1, title: "P1", dueDate: "2026-10-15" },
      { id: 2, title: "P2", dueDate: "2026-11-10" },
    ],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [
      { studentId: 1, practiceId: 1, date: "2026-10-12" },
      { studentId: 1, practiceId: 2, date: "2026-11-14" },
    ],
  };

  const result = deletePractice(data, 1);

  // Practice 1 and every delivery with practiceId 1 are gone; practice 2's stays.
  assert.deepStrictEqual(result.practices, [
    { id: 2, title: "P2", dueDate: "2026-11-10" },
  ]);
  assert.deepStrictEqual(result.deliveries, [
    { studentId: 1, practiceId: 2, date: "2026-11-14" },
  ]);
});

test("deletePractice returns the same data object when the id is unknown", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  assert.strictEqual(deletePractice(data, 999), data);
});

test("markDelivery adds a delivery when the (student, practice) pair is absent", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };

  const result = markDelivery(data, { studentId: 1, practiceId: 2, date: "2026-11-03" });

  // The new pair is present and the pre-existing delivery is preserved.
  assert.deepStrictEqual(result.deliveries, [
    { studentId: 1, practiceId: 1, date: "2026-10-12" },
    { studentId: 1, practiceId: 2, date: "2026-11-03" },
  ]);
});

test("markDelivery replaces the existing delivery without duplicating the pair", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };

  const result = markDelivery(data, { studentId: 1, practiceId: 1, date: "2026-10-20" });

  // The old date is replaced (not appended): the pair appears exactly once.
  assert.deepStrictEqual(result.deliveries, [
    { studentId: 1, practiceId: 1, date: "2026-10-20" },
  ]);
});

test("markDelivery does not mutate the input data", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  const before = structuredClone(data);

  const result = markDelivery(data, { studentId: 1, practiceId: 2, date: "2026-11-03" });

  // A new object and array are returned; the original data is left untouched.
  assert.notStrictEqual(result, data);
  assert.notStrictEqual(result.deliveries, data.deliveries);
  assert.deepStrictEqual(data, before);
});

test("unmarkDelivery removes the delivery of an existing pair", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [
      { studentId: 1, practiceId: 1, date: "2026-10-12" },
      { studentId: 1, practiceId: 2, date: "2026-11-03" },
    ],
  };

  const result = unmarkDelivery(data, { studentId: 1, practiceId: 1 });

  // Only the (1, 1) pair is removed; the other delivery stays.
  assert.deepStrictEqual(result.deliveries, [
    { studentId: 1, practiceId: 2, date: "2026-11-03" },
  ]);
});

test("unmarkDelivery returns the same data object for a pair without a delivery", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };

  // Neither pair carries a delivery: the very same object comes back.
  assert.strictEqual(unmarkDelivery(data, { studentId: 1, practiceId: 2 }), data);
  assert.strictEqual(unmarkDelivery(data, { studentId: 2, practiceId: 1 }), data);
});

test("unmarkDelivery does not mutate the input data", () => {
  const data = {
    practices: [{ id: 1, title: "P1", dueDate: "2026-10-15" }],
    students: [{ id: 1, name: "Ada", group: "2A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  const before = structuredClone(data);

  const result = unmarkDelivery(data, { studentId: 1, practiceId: 1 });

  // A new object and array are returned; the original data is left untouched.
  assert.notStrictEqual(result, data);
  assert.notStrictEqual(result.deliveries, data.deliveries);
  assert.deepStrictEqual(data, before);
});
