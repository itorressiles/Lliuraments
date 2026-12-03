/**
 * Browser glue for the Lliuraments page: fetches data from the API and
 * renders the read-only grid. Domain helpers live in lliuraments.js.
 */
import {
  getStatus,
  getStudentCounts,
  getPracticeSummary,
} from "./lliuraments.js";

// User-facing (Catalan) labels for the internal status keys.
const STATUS_LABELS = { delivered: "Lliurat", late: "Tard", pending: "Pendent" };

/** Format an ISO date (YYYY-MM-DD) as DD/MM/YYYY. */
function formatDate(iso) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** Catalan text describing the days left until the due date. */
function daysText(daysRemaining) {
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

/** Create an element with an optional class and text-only content. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

/** Build the status badge (text label always present, colour is secondary). */
function badge(status, date) {
  const cell = el("td");
  cell.appendChild(el("span", `badge badge-${status}`, STATUS_LABELS[status]));
  if (date) {
    cell.appendChild(el("span", "cell-date", formatDate(date)));
  }
  return cell;
}

/** Build the whole grid table from the loaded data. */
function buildTable(data) {
  const { practices, students, deliveries } = data;
  const table = el("table", "grid");

  // Header: corner cell, one column per practice, then the summary column.
  const head = el("thead");
  const headRow = el("tr");
  const corner = el("th", "col-student", "Alumnat");
  corner.scope = "col";
  headRow.appendChild(corner);
  for (const practice of practices) {
    const th = el("th", "col-practice");
    th.scope = "col";
    const summary = getPracticeSummary(practice, students, deliveries);
    th.appendChild(el("span", "p-title", practice.title));
    th.appendChild(
      el(
        "span",
        "p-meta",
        `${formatDate(practice.dueDate)} · ${daysText(summary.daysRemaining)}`,
      ),
    );
    headRow.appendChild(th);
  }
  const summaryHead = el("th", "col-summary", "Resum");
  summaryHead.scope = "col";
  headRow.appendChild(summaryHead);
  head.appendChild(headRow);
  table.appendChild(head);

  const body = el("tbody");
  for (const student of students) {
    const row = el("tr");
    const name = el("th", "cell-student", student.name);
    name.scope = "row";
    if (student.group) {
      name.appendChild(el("span", "group", ` (${student.group})`));
    }
    row.appendChild(name);
    for (const practice of practices) {
      const delivery =
        deliveries.find(
          (d) => d.studentId === student.id && d.practiceId === practice.id,
        ) || null;
      const cell = badge(getStatus(delivery, practice), delivery && delivery.date);
      cell.setAttribute("data-label", practice.title);
      row.appendChild(cell);
    }
    const counts = getStudentCounts(student.id, practices, deliveries);
    const summaryCell = el(
      "td",
      "cell-summary",
      `${counts.delivered} lliurats · ${counts.late} tardor · ${counts.pending} pendents`,
    );
    summaryCell.setAttribute("data-label", "Resum");
    row.appendChild(summaryCell);
    body.appendChild(row);
  }
  table.appendChild(body);

  // Footer row: per-practice delivery percentage and days remaining.
  const foot = el("tfoot");
  const footRow = el("tr");
  const footLabel = el("th", "col-student", "Progràs");
  footLabel.scope = "row";
  footRow.appendChild(footLabel);
  for (const practice of practices) {
    const summary = getPracticeSummary(practice, students, deliveries);
    const cell = el(
      "td",
      null,
      `${summary.percent}% · ${daysText(summary.daysRemaining)}`,
    );
    cell.setAttribute("data-label", practice.title);
    footRow.appendChild(cell);
  }
  foot.appendChild(footRow);
  table.appendChild(foot);

  return table;
}

/** Draw the page: either the grid, or a Catalan message in its place. */
function render(data) {
  const main = document.querySelector("main");
  main.replaceChildren();

  const section = el("section", "card");
  section.setAttribute("aria-labelledby", "grid-title");
  const title = el("h2", null, "Taula de lliuraments");
  title.id = "grid-title";
  section.appendChild(title);

  const wrap = el("div", "table-wrap");
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-labelledby", "grid-title");
  wrap.tabIndex = 0;

  if (!data || !Array.isArray(data.practices) || !Array.isArray(data.students)) {
    wrap.appendChild(el("p", "status status-error", "Error en carregar les dades."));
  } else if (data.practices.length === 0 || data.students.length === 0) {
    wrap.appendChild(el("p", "status", "Encara no hi ha dades."));
  } else {
    wrap.appendChild(buildTable(data));
  }

  section.appendChild(wrap);
  main.appendChild(section);
}

async function loadData() {
  let data = null;
  try {
    const response = await fetch("/api/data", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    data = await response.json();
  } catch {
    data = null;
  }
  render(data);
}

loadData();
