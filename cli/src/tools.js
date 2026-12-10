import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Resolve data/lliuraments.json relative to this file, not the current working directory.
const dataPath = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "lliuraments.json");

/**
 * Reads and parses the data file. Called on every tool invocation so the
 * tools always see the current data. Never writes to the file.
 */
function loadData() {
  return JSON.parse(readFileSync(dataPath, "utf8"));
}

/**
 * Normalizes a name for comparison: lowercases it and removes accents,
 * so "julia" matches "Júlia".
 */
function normalizeName(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * Validates that studentId is an integer id of an existing student.
 * Returns the student or an error object.
 */
function findStudentById(students, studentId) {
  if (!Number.isInteger(studentId)) {
    return { error: "studentId must be an integer" };
  }
  const student = students.find((candidate) => candidate.id === studentId);
  if (!student) {
    return { error: "student not found" };
  }
  return { student };
}

/**
 * Finds a student by first name, ignoring case and accents.
 * Returns the student or { error: "student not found" }.
 */
export function get_student_by_name({ name } = {}) {
  try {
    if (typeof name !== "string" || name.trim() === "") {
      return { error: "name must be a non-empty string" };
    }
    const data = loadData();
    const query = normalizeName(name.trim());
    const student = data.students.find(
      (candidate) => normalizeName(candidate.name.split(" ")[0]) === query
    );
    if (!student) {
      return { error: "student not found" };
    }
    return { ...student };
  } catch {
    return { error: "failed to read data file" };
  }
}

/**
 * Returns how many practices a student delivered on time, delivered late,
 * and has not delivered yet.
 */
export function get_student_summary({ studentId } = {}) {
  try {
    const data = loadData();
    const found = findStudentById(data.students, studentId);
    if (found.error) {
      return found;
    }
    const deliveriesByPracticeId = new Map(
      data.deliveries
        .filter((delivery) => delivery.studentId === studentId)
        .map((delivery) => [delivery.practiceId, delivery])
    );
    let delivered = 0;
    let late = 0;
    let pending = 0;
    for (const practice of data.practices) {
      const delivery = deliveriesByPracticeId.get(practice.id);
      if (!delivery) {
        pending += 1;
      } else if (delivery.date > practice.dueDate) {
        late += 1;
      } else {
        delivered += 1;
      }
    }
    return { studentId, delivered, late, pending };
  } catch {
    return { error: "failed to read data file" };
  }
}

/**
 * Returns the practices a student has not delivered yet.
 */
export function get_pending_practices({ studentId } = {}) {
  try {
    const data = loadData();
    const found = findStudentById(data.students, studentId);
    if (found.error) {
      return found;
    }
    const deliveredPracticeIds = new Set(
      data.deliveries
        .filter((delivery) => delivery.studentId === studentId)
        .map((delivery) => delivery.practiceId)
    );
    const practices = data.practices
      .filter((practice) => !deliveredPracticeIds.has(practice.id))
      .map(({ id, title, dueDate }) => ({ id, title, dueDate }));
    return { studentId, practices };
  } catch {
    return { error: "failed to read data file" };
  }
}

/** Maps each tool name to its function. */
export const TOOLS = {
  get_student_by_name,
  get_student_summary,
  get_pending_practices,
};

/** Function-calling schema for each tool, one entry per function. */
export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "get_student_by_name",
      description:
        "Looks up a student by their first name, ignoring case and accents. " +
        "Use this first to find a student and obtain their studentId, which is " +
        "required by get_student_summary and get_pending_practices.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: {
            type: "string",
            description: "The student's first name (given name), not the surname.",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_student_summary",
      description:
        "Returns how many practices a student delivered on time, delivered late, " +
        "and has not delivered yet. Use this to summarize a student's delivery " +
        "status. Requires the studentId obtained from get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description: "The id of an existing student, obtained from get_student_by_name.",
          },
        },
        required: ["studentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pending_practices",
      description:
        "Returns the practices a student has not delivered yet. Use this to see " +
        "what work is still pending for a student. Requires the studentId obtained " +
        "from get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description: "The id of an existing student, obtained from get_student_by_name.",
          },
        },
        required: ["studentId"],
      },
    },
  },
];
