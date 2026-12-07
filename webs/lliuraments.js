/**
 * Pure domain logic for Lliuraments (no DOM, no http, no I/O).
 * Shared by server.js, webs/main.js and the unit tests.
 */

/**
 * Status of a single delivery for a practice.
 *
 * @param {{ date: string } | null | undefined} delivery - delivery with an
 *   ISO `date` (YYYY-MM-DD), or null/undefined when nothing was delivered.
 * @param {{ dueDate: string }} practice - practice with an ISO `dueDate`.
 * @returns {"delivered" | "late" | "pending"}
 */
export function getStatus(delivery, practice) {
  if (!delivery || !delivery.date) {
    return "pending";
  }
  // ISO dates (YYYY-MM-DD) compare correctly as plain strings.
  return delivery.date <= practice.dueDate ? "delivered" : "late";
}

/**
 * Count delivered / late / pending deliveries for one student across all
 * practices (one delivery slot per practice).
 *
 * @param {number|string} studentId
 * @param {Array<{ id: number|string, dueDate: string }>} practices
 * @param {Array<{ studentId: number|string, practiceId: number|string, date: string }>} deliveries
 * @returns {{ delivered: number, late: number, pending: number }}
 */
export function getStudentCounts(studentId, practices, deliveries) {
  const counts = { delivered: 0, late: 0, pending: 0 };
  for (const practice of practices) {
    const delivery =
      deliveries.find(
        (d) => d.studentId === studentId && d.practiceId === practice.id,
      ) || null;
    counts[getStatus(delivery, practice)] += 1;
  }
  return counts;
}

/**
 * Delivery summary for one practice: how many students have delivered, the
 * delivered percentage (floored) and the calendar days left until the due
 * date (negative = overdue, 0 = due today).
 *
 * @param {{ id: number|string, dueDate: string }} practice - the practice
 *   being summarised (its `id` selects the deliveries, its `dueDate` the
 *   remaining days).
 * @param {Array<{ id: number|string }>} students
 * @param {Array<{ studentId, practiceId, date: string }>} deliveries
 * @param {Date} [today] - reference date (defaults to now); injectable for tests.
 * @returns {{ delivered: number, total: number, percent: number, daysRemaining: number }}
 */
export function getPracticeSummary(practice, students, deliveries, today = new Date()) {
  const total = students.length;
  let delivered = 0;
  for (const student of students) {
    const delivery = deliveries.find(
      (d) => d.studentId === student.id && d.practiceId === practice.id,
    );
    if (delivery) {
      delivered += 1;
    }
  }
  const percent = total === 0 ? 0 : Math.floor((delivered / total) * 100);

  // daysRemaining counts calendar days from `today` to the due date.
  const reference = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const [year, month, day] = practice.dueDate.split("-").map(Number);
  const due = Date.UTC(year, month - 1, day);
  const daysRemaining = Math.round((due - reference) / 86_400_000);

  return { delivered, total, percent, daysRemaining };
}

/**
 * Catalan phrase describing the time left until the due date (used by the
 * page in the practice headers and the progress footer).
 *
 * @param {number} daysRemaining - calendar days until the due date
 *   (negative = overdue, 0 = due today).
 * @returns {string} e.g. "lliurament avui", "queda 1 dia", "queden 14 dies",
 *   "en retard 1 dia", "en retard 5 dies".
 */
export function daysText(daysRemaining) {
  if (daysRemaining === 0) {
    return "lliurament avui";
  }
  if (daysRemaining === 1) {
    return "queda 1 dia";
  }
  if (daysRemaining === -1) {
    return "en retard 1 dia";
  }
  if (daysRemaining < 0) {
    return `en retard ${-daysRemaining} dies`;
  }
  return `queden ${daysRemaining} dies`;
}

/**
 * Add a student. Returns a NEW data object with the student appended and an
 * auto-increment id (max existing student id + 1). The input `data` is never
 * mutated.
 *
 * @param {{ students: Array, deliveries: Array }} data
 * @param {{ name: string, group: string }} student - the new student's fields.
 * @returns a new data object with the student added.
 */
export function addStudent(data, { name, group }) {
  const students = data.students.map((student) => ({ ...student }));
  const nextId =
    students.reduce((max, student) => Math.max(max, student.id), 0) + 1;
  students.push({ id: nextId, name, group });
  return { ...data, students };
}

/**
 * Update the student with the given id. Returns a NEW data object with that
 * student's name and group replaced, or the original `data` unchanged when the
 * id is not found.
 *
 * @param {{ students: Array, deliveries: Array }} data
 * @param {number|string} id - the student id to change.
 * @param {{ name: string, group: string }} fields - the new field values.
 * @returns a new data object, or `data` unchanged when the id is unknown.
 */
export function updateStudent(data, id, { name, group }) {
  if (!data.students.some((student) => student.id === id)) {
    return data;
  }
  const students = data.students.map((student) =>
    student.id === id ? { ...student, name, group } : { ...student },
  );
  return { ...data, students };
}

/**
 * Delete the student with the given id and cascade-delete that student's
 * deliveries. Returns a NEW data object, or the original `data` unchanged when
 * the id is not found.
 *
 * @param {{ students: Array, deliveries: Array }} data
 * @param {number|string} id - the student id to remove.
 * @returns a new data object, or `data` unchanged when the id is unknown.
 */
export function deleteStudent(data, id) {
  if (!data.students.some((student) => student.id === id)) {
    return data;
  }
  const students = data.students.filter((student) => student.id !== id);
  const deliveries = data.deliveries.filter(
    (delivery) => delivery.studentId !== id,
  );
  return { ...data, students, deliveries };
}

/**
 * Add a practice. Returns a NEW data object with the practice appended and an
 * auto-increment id (max existing practice id + 1). The input `data` is never
 * mutated.
 *
 * @param {{ practices: Array, deliveries: Array }} data
 * @param {{ title: string, dueDate: string }} practice - the new practice's fields.
 * @returns a new data object with the practice added.
 */
export function addPractice(data, { title, dueDate }) {
  const practices = data.practices.map((practice) => ({ ...practice }));
  const nextId =
    practices.reduce((max, practice) => Math.max(max, practice.id), 0) + 1;
  practices.push({ id: nextId, title, dueDate });
  return { ...data, practices };
}

/**
 * Update the practice with the given id. Returns a NEW data object with that
 * practice's title and due date replaced, or the original `data` unchanged when
 * the id is not found.
 *
 * @param {{ practices: Array, deliveries: Array }} data
 * @param {number|string} id - the practice id to change.
 * @param {{ title: string, dueDate: string }} fields - the new field values.
 * @returns a new data object, or `data` unchanged when the id is unknown.
 */
export function updatePractice(data, id, { title, dueDate }) {
  if (!data.practices.some((practice) => practice.id === id)) {
    return data;
  }
  const practices = data.practices.map((practice) =>
    practice.id === id ? { ...practice, title, dueDate } : { ...practice },
  );
  return { ...data, practices };
}

/**
 * Mark a delivery for one (studentId, practiceId) pair: the delivery is added
 * when the pair is absent and replaced when it is already present. Returns a
 * NEW data object; the input `data` is never mutated. The server validates the
 * ids before calling this function, which only writes the pair.
 *
 * @param {{ deliveries: Array<{ studentId, practiceId, date: string }> }} data
 * @param {{ studentId: number|string, practiceId: number|string, date: string }} delivery
 * @returns a new data object with the pair added or replaced.
 */
export function markDelivery(data, { studentId, practiceId, date }) {
  const deliveries = data.deliveries.filter(
    (delivery) => delivery.studentId !== studentId || delivery.practiceId !== practiceId,
  );
  deliveries.push({ studentId, practiceId, date });
  return { ...data, deliveries };
}

/**
 * Remove the delivery of one (studentId, practiceId) pair (the "unmark" that
 * unlocks a locked cell). Returns a NEW data object without that pair, or the
 * original `data` unchanged when the pair has no delivery. The input `data`
 * is never mutated.
 *
 * @param {{ deliveries: Array<{ studentId, practiceId, date: string }> }} data
 * @param {{ studentId: number|string, practiceId: number|string }} pair - the
 *   (studentId, practiceId) pair whose delivery must be removed.
 * @returns a new data object with the pair removed, or `data` unchanged when
 *   the pair has no delivery.
 */
export function unmarkDelivery(data, { studentId, practiceId }) {
  if (
    !data.deliveries.some(
      (delivery) =>
        delivery.studentId === studentId && delivery.practiceId === practiceId,
    )
  ) {
    return data;
  }
  const deliveries = data.deliveries.filter(
    (delivery) =>
      delivery.studentId !== studentId || delivery.practiceId !== practiceId,
  );
  return { ...data, deliveries };
}

/**
 * Delete the practice with the given id and cascade-delete that practice's
 * deliveries. Returns a NEW data object, or the original `data` unchanged when
 * the id is not found.
 *
 * @param {{ practices: Array, deliveries: Array }} data
 * @param {number|string} id - the practice id to remove.
 * @returns a new data object, or `data` unchanged when the id is unknown.
 */
export function deletePractice(data, id) {
  if (!data.practices.some((practice) => practice.id === id)) {
    return data;
  }
  const practices = data.practices.filter((practice) => practice.id !== id);
  const deliveries = data.deliveries.filter(
    (delivery) => delivery.practiceId !== id,
  );
  return { ...data, practices, deliveries };
}
