/**
 * Browser glue for the Lliuraments page: fetches data from the API, renders
 * the grid and wires the student-management form, the practice-management
 * form and the inline per-cell delivery editor. Domain helpers live in
 * lliuraments.js. All data changes go through the API and re-render from the
 * server's JSON response (no full page reload).
 */
import {
  getStatus,
  getStudentCounts,
  getPracticeSummary,
} from "./lliuraments.js";

// User-facing (Catalan) labels for the internal status keys.
const STATUS_LABELS = { delivered: "Lliurat", late: "Tard", pending: "Pendent" };

// The single data object, kept in sync with the server after every mutation.
let currentData = null;

// The student currently being edited (null while adding a new student).
let editingId = null;

// The practice currently being edited (null while adding a new practice).
let editingPracticeId = null;

// Cached references to the static form controls (resolved once at startup).
let nameInput;
let groupInput;
let submitButton;
let studentForm;
let formStatus;

let practiceTitleInput;
let practiceDateInput;
let practiceSubmit;
let practiceForm;
let practiceFormStatus;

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

/** Build the grid table (header, student rows, footer) from the loaded data. */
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
    th.appendChild(buildPracticeActions(practice));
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
    const name = el("th", "cell-student");
    name.scope = "row";
    name.appendChild(el("span", "student-name", student.name));
    if (student.group) {
      name.appendChild(el("span", "group", ` (${student.group})`));
    }
    name.appendChild(buildRowActions(student));
    row.appendChild(name);
    for (const practice of practices) {
      const cell = deliveryCell(data, student, practice);
      cell.dataset.student = String(student.id);
      cell.dataset.practice = String(practice.id);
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

/** Build the "Edita" / "Esborra" action buttons shown next to a student name. */
function buildRowActions(student) {
  const actions = el("span", "row-actions");

  const edit = el("button", "row-btn", "Edita");
  edit.type = "button";
  edit.dataset.action = "edit";
  edit.dataset.id = String(student.id);

  const remove = el("button", "row-btn row-btn-danger", "Esborra");
  remove.type = "button";
  remove.dataset.action = "delete";
  remove.dataset.id = String(student.id);

  actions.appendChild(edit);
  actions.appendChild(remove);
  return actions;
}

/** Build the "Edita" / "Esborra" action buttons shown in a practice header. */
function buildPracticeActions(practice) {
  const actions = el("span", "col-actions");

  const edit = el("button", "row-btn", "Edita");
  edit.type = "button";
  edit.dataset.action = "edit-practice";
  edit.dataset.id = String(practice.id);

  const remove = el("button", "row-btn row-btn-danger", "Esborra");
  remove.type = "button";
  remove.dataset.action = "delete-practice";
  remove.dataset.id = String(practice.id);

  actions.appendChild(edit);
  actions.appendChild(remove);
  return actions;
}

/**
 * Build one grid cell for a student/practice pair. A pending cell also gets a
 * "Marca" button that opens the inline date editor. A marked (delivered/late)
 * cell is locked: it shows the badge, the date and a "Desmarca" button that
 * asks for confirmation before reopening the editor.
 */
function deliveryCell(data, student, practice) {
  const delivery =
    data.deliveries.find(
      (d) => d.studentId === student.id && d.practiceId === practice.id,
    ) || null;
  const cell = badge(getStatus(delivery, practice), delivery && delivery.date);
  if (!delivery) {
    const mark = el("button", "row-btn", "Marca");
    mark.type = "button";
    mark.dataset.action = "mark-delivery";
    mark.dataset.student = String(student.id);
    mark.dataset.practice = String(practice.id);
    cell.appendChild(mark);
    return cell;
  }
  // Locked cell: the undo button is the only way to edit it again.
  const unmark = el("button", "row-btn", "Desmarca");
  unmark.type = "button";
  unmark.dataset.action = "unmark-delivery";
  unmark.dataset.student = String(student.id);
  unmark.dataset.practice = String(practice.id);
  cell.appendChild(unmark);
  return cell;
}

/**
 * Replace a cell's content with the inline date editor: a labelled date input
 * (pre-filled with `prefill` when reopening a locked cell) plus the "Desa"
 * and "Cancel·la" buttons, kept on one compact line (the wrapper wraps onto
 * its own line on narrow screens so the cell stays one row).
 */
function openDeliveryEditor(cell, prefill) {
  cell.replaceChildren();

  const editor = el("span", "cell-editor");

  const label = el("label", "editor-label", "Data d'lliurament");
  label.htmlFor = "delivery-date";

  const input = el("input", "editor-date");
  input.type = "date";
  input.id = "delivery-date";
  input.name = "delivery-date";
  input.required = true;
  if (prefill) {
    input.value = prefill;
  }

  const save = el("button", "row-btn", "Desa");
  save.type = "button";
  save.dataset.action = "save-delivery";

  // A pending cell offers "Cancel·la" (close the editor); a reopened locked
  // cell offers "Esborra" (clear the delivery through the API) instead.
  const second = prefill
    ? el("button", "row-btn row-btn-danger", "Esborra")
    : el("button", "row-btn", "Cancel·la");
  second.type = "button";
  second.dataset.action = prefill ? "delete-delivery" : "cancel-delivery";
  second.dataset.student = String(cell.dataset.student);
  second.dataset.practice = String(cell.dataset.practice);

  editor.append(label, input, save, second);
  cell.appendChild(editor);
  input.focus();
}

/** Rebuild a cell from the current data (used by "Cancel·la"). */
function restoreDeliveryCell(cell) {
  const { students, practices } = currentData;
  const student = students.find((s) => String(s.id) === cell.dataset.student);
  const practice = practices.find((p) => String(p.id) === cell.dataset.practice);
  if (!student || !practice) {
    return;
  }
  cell.replaceChildren();
  const rebuilt = deliveryCell(currentData, student, practice);
  cell.append(...rebuilt.childNodes);
}

/** Show a Catalan error message inside the cell (visible feedback on failure). */
function showCellError(cell, message) {
  const status = el("p", "cell-error", message);
  cell.appendChild(status);
}

/** Save the edited delivery through the API, then re-render from the response. */
async function handleMarkDelivery(cell, input) {
  const date = input.value;
  if (!date) {
    showCellError(cell, "Indiqueu la data d'lliurament.");
    return;
  }
  const body = {
    studentId: Number(cell.dataset.student),
    practiceId: Number(cell.dataset.practice),
    date,
  };
  await mutate("PUT", "/api/deliveries", body, (message) => {
    showCellError(cell, message);
  });
}

/** Redraw the grid table (or a Catalan message) inside the grid card. */
function renderGrid(data) {
  const main = document.querySelector("main");
  const wrap = main.querySelector(".table-wrap");
  if (!wrap) {
    return;
  }
  wrap.replaceChildren();

  if (!data || !Array.isArray(data.practices) || !Array.isArray(data.students)) {
    wrap.appendChild(el("p", "status status-error", "Error en carregar les dades."));
  } else if (data.practices.length === 0 || data.students.length === 0) {
    wrap.appendChild(el("p", "status", "Encara no hi ha dades."));
  } else {
    wrap.appendChild(buildTable(data));
  }
}

/** Redraw the grid from `data` and reset the forms back to "add" mode. */
function render(data) {
  currentData = data;
  editingId = null;
  editingPracticeId = null;
  renderGrid(data);
  resetForm();
  resetPracticeForm();
}

/** Put the form back into "add a new student" mode. */
function resetForm() {
  if (!studentForm) {
    return;
  }
  editingId = null;
  nameInput.value = "";
  groupInput.value = "";
  submitButton.textContent = "Afegeix";
  formStatus.hidden = true;
  formStatus.textContent = "";
}

/** Put the practice form back into "add a new practice" mode. */
function resetPracticeForm() {
  if (!practiceForm) {
    return;
  }
  editingPracticeId = null;
  practiceTitleInput.value = "";
  practiceDateInput.value = "";
  practiceSubmit.textContent = "Afegeix";
  practiceFormStatus.hidden = true;
  practiceFormStatus.textContent = "";
}

/** Show a Catalan error message in the form area (visible feedback on failure). */
function showFormError(message) {
  if (!formStatus) {
    return;
  }
  formStatus.textContent = message;
  formStatus.hidden = false;
}

/** Show a Catalan error message in the practice form area (feedback on failure). */
function showPracticeError(message) {
  if (!practiceFormStatus) {
    return;
  }
  practiceFormStatus.textContent = message;
  practiceFormStatus.hidden = false;
}

/** Pre-fill the form to edit an existing student and switch to "update" mode. */
function startEdit(student) {
  editingId = student.id;
  nameInput.value = student.name;
  groupInput.value = student.group || "";
  submitButton.textContent = "Actualitza";
  formStatus.hidden = true;
  nameInput.focus();
}

/** Pre-fill the practice form to edit a practice and switch to "update" mode. */
function startEditPractice(practice) {
  editingPracticeId = practice.id;
  practiceTitleInput.value = practice.title;
  practiceDateInput.value = practice.dueDate;
  practiceSubmit.textContent = "Actualitza";
  practiceFormStatus.hidden = true;
  practiceTitleInput.focus();
}

/** Send a mutation to the API; on success re-render from the JSON response. */
async function mutate(method, url, body, onError) {
  try {
    const options = { method, cache: "no-store" };
    if (body !== undefined) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    if (!response.ok) {
      onError("S'ha produït un error en desar les dades.");
      return false;
    }
    const data = await response.json();
    render(data);
    return true;
  } catch {
    onError("No s'ha pogut connectar amb el servidor.");
    return false;
  }
}

/** Handle a click on a student row's or a practice header's action button. */
async function handleRowAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button || !currentData) {
    return;
  }

  // Delivery editor: "Marca" opens the inline date editor, "Desa" saves it
  // through the API and "Cancel·la" closes it without any request.
  if (button.dataset.action === "mark-delivery") {
    openDeliveryEditor(button.closest("td"));
    return;
  }
  if (button.dataset.action === "save-delivery") {
    const cell = button.closest("td");
    const input = cell.querySelector("input");
    if (input) {
      await handleMarkDelivery(cell, input);
    }
    return;
  }
  if (button.dataset.action === "cancel-delivery") {
    restoreDeliveryCell(button.closest("td"));
    return;
  }

  // Locked cell: "Desmarca" asks for confirmation and, when accepted,
  // reopens the editor pre-filled with the current delivery date.
  if (button.dataset.action === "unmark-delivery") {
    const cell = button.closest("td");
    const student = currentData.students.find(
      (s) => String(s.id) === button.dataset.student,
    );
    const practice = currentData.practices.find(
      (p) => String(p.id) === button.dataset.practice,
    );
    const delivery = currentData.deliveries.find(
      (d) =>
        String(d.studentId) === button.dataset.student &&
        String(d.practiceId) === button.dataset.practice,
    );
    if (!student || !practice || !delivery) {
      return;
    }
    if (
      !window.confirm(
        `Segur que voleu desmarcar l'lliurament d'${student.name} a ${practice.title}?`,
      )
    ) {
      return;
    }
    openDeliveryEditor(cell, delivery.date);
    return;
  }

  // Unlocked editor: "Esborra" clears the delivery through the API.
  if (button.dataset.action === "delete-delivery") {
    const cell = button.closest("td");
    await mutate(
      "DELETE",
      `/api/deliveries/${button.dataset.student}/${button.dataset.practice}`,
      undefined,
      (message) => {
        showCellError(cell, message);
      },
    );
    return;
  }

  const id = Number(button.dataset.id);
  const action = button.dataset.action;

  if (action === "edit-practice" || action === "delete-practice") {
    const practice = currentData.practices.find((p) => p.id === id);
    if (!practice) {
      return;
    }
    if (action === "edit-practice") {
      startEditPractice(practice);
      return;
    }
    if (
      window.confirm(`Segur que voleu esborar la pràctica ${practice.title}?`)
    ) {
      await mutate("DELETE", `/api/practices/${id}`, undefined, showPracticeError);
    }
    return;
  }

  const student = currentData.students.find((s) => s.id === id);
  if (!student) {
    return;
  }

  if (action === "edit") {
    startEdit(student);
    return;
  }

  if (action === "delete") {
    if (!window.confirm(`Segur que voleu esborar l'alumne ${student.name}?`)) {
      return;
    }
    await mutate("DELETE", `/api/students/${id}`, undefined, showFormError);
  }
}

/** Submit the student form: create a new student or update the edited one. */
async function handleFormSubmit(event) {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) {
    return;
  }
  const group = groupInput.value.trim();
  if (editingId === null) {
    await mutate("POST", "/api/students", { name, group }, showFormError);
  } else {
    await mutate("PUT", `/api/students/${editingId}`, { name, group }, showFormError);
  }
}

/** Submit the practice form: create a new practice or update the edited one. */
async function handlePracticeSubmit(event) {
  event.preventDefault();
  const title = practiceTitleInput.value.trim();
  const dueDate = practiceDateInput.value.trim();
  if (!title || !dueDate) {
    return;
  }
  if (editingPracticeId === null) {
    await mutate("POST", "/api/practices", { title, dueDate }, showPracticeError);
  } else {
    await mutate(
      "PUT",
      `/api/practices/${editingPracticeId}`,
      { title, dueDate },
      showPracticeError,
    );
  }
}

/** Load the data from the API and render the grid. */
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

/** Wire the static form and grid event handlers, then load the data. */
function init() {
  const main = document.querySelector("main");
  studentForm = document.getElementById("student-form");
  nameInput = document.getElementById("student-name");
  groupInput = document.getElementById("student-group");
  submitButton = document.getElementById("student-submit");
  formStatus = document.getElementById("form-status");

  practiceForm = document.getElementById("practice-form");
  practiceTitleInput = document.getElementById("practice-title");
  practiceDateInput = document.getElementById("practice-date");
  practiceSubmit = document.getElementById("practice-submit");
  practiceFormStatus = document.getElementById("practice-form-status");

  main.addEventListener("click", handleRowAction);
  studentForm.addEventListener("submit", handleFormSubmit);
  practiceForm.addEventListener("submit", handlePracticeSubmit);

  loadData();
}

init();
