import "./style.css";
import {
  MAX_IMPORT_BYTES,
  MAX_TASK_LENGTH,
  MAX_TASKS,
  buildExportPayload,
  countRemaining,
  createTask,
  filterTasks,
  getAddTaskError,
  parseImport,
  removeCompleted,
  updateTaskText,
} from "./tasks.js";
import {
  STORAGE_KEY,
  backupUnreadableData,
  loadTasks,
  parseStoredTasks,
  saveTasks as writeTasks,
} from "./storage.js";

const STATUS_TIMEOUT_MS = 4000;
const SAVE_ERROR_MESSAGE =
  "Couldn't save to this browser's storage. Changes may be lost on reload.";
const EMPTY_TASK_MESSAGE = "Enter a task name. Blank tasks aren't added.";
const EMPTY_EDIT_MESSAGE = "Enter a task name. Blank edits aren't saved.";
const TASK_LIMIT_MESSAGE = `You've reached the limit of ${MAX_TASKS} tasks. Delete a task before adding another.`;

const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const list = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const exportBtn = document.querySelector("#export-btn");
const importBtn = document.querySelector("#import-btn");
const clearCompletedBtn = document.querySelector("#clear-completed-btn");
const importInput = document.querySelector("#import-input");
const statusEl = document.querySelector("#status");
const remainingCountEl = document.querySelector("#remaining-count");
const filterBar = document.querySelector("#task-filters");
const filterButtons = [...filterBar.querySelectorAll("[data-filter]")];

const storage = getStorage();
const loaded = loadTasks(storage);
let tasks = loaded.tasks;
let editingId = null;
let activeFilter = "all";
let statusTimer;

init();

function init() {
  renderTasks();
  reportLoadIssue();

  form.addEventListener("submit", handleAdd);
  input.addEventListener("input", handleInput);
  list.addEventListener("change", handleToggle);
  list.addEventListener("click", handleDelete);
  list.addEventListener("click", handleEditClick);
  list.addEventListener("submit", handleEditSubmit);
  list.addEventListener("keydown", handleEditKeydown);
  list.addEventListener("input", handleEditInput);
  filterBar.addEventListener("click", handleFilterClick);
  exportBtn.addEventListener("click", handleExport);
  importBtn.addEventListener("click", () => importInput.click());
  clearCompletedBtn.addEventListener("click", handleClearCompleted);
  importInput.addEventListener("change", handleImport);
  window.addEventListener("storage", handleStorageSync);
}

/* ---------- Task actions ---------- */

function handleAdd(event) {
  event.preventDefault();

  input.removeAttribute("aria-invalid");
  const addError = getAddTaskError(input.value, tasks.length);
  if (addError) {
    if (addError === "empty") input.setAttribute("aria-invalid", "true");
    showStatus(addError === "empty" ? EMPTY_TASK_MESSAGE : TASK_LIMIT_MESSAGE, "error");
    input.focus();
    return;
  }

  const task = createTask(input.value);
  if (!task) return;

  tasks = [...tasks, task];
  const saved = saveTasks();

  if (activeFilter !== "done") {
    list.append(buildTaskElement(task));
  }
  updateEmptyState();

  input.value = "";
  input.focus();

  if (saved) showStatus("Task added.", "success");
}

function handleInput() {
  input.removeAttribute("aria-invalid");
  if (statusEl.textContent === EMPTY_TASK_MESSAGE) clearStatus();
}

function handleToggle(event) {
  const checkbox = event.target.closest(".task__checkbox");
  if (!checkbox) return;

  const row = checkbox.closest(".task");
  const task = tasks.find((item) => item.id === row.dataset.id);
  if (!task) return;

  const done = checkbox.checked;
  const updatedTask = { ...task, done };
  const stillVisible = filterTasks([updatedTask], activeFilter).length > 0;
  const nextRow = row.nextElementSibling || row.previousElementSibling;
  const hadFocus = row.contains(document.activeElement);

  tasks = tasks.map((item) => (item.id === task.id ? updatedTask : item));
  clearStatus();

  if (!stillVisible) {
    row.remove();
    updateEmptyState();
    if (hadFocus) {
      (nextRow?.querySelector(".task__checkbox") ?? input)?.focus();
    }
  } else {
    row.classList.toggle("task--done", done);
    updateEmptyState();
  }

  saveTasks();
}

function handleDelete(event) {
  const button = event.target.closest(".task__delete");
  if (!button) return;

  const row = button.closest(".task");
  const id = row.dataset.id;
  const nextRow = row.nextElementSibling || row.previousElementSibling;

  tasks = tasks.filter((item) => item.id !== id);
  clearStatus();
  const saved = saveTasks();

  row.remove();
  updateEmptyState();

  const focusTarget = nextRow ? nextRow.querySelector(".task__checkbox") : input;
  focusTarget?.focus();

  if (saved) showStatus("Task deleted.", "success");
}

/* ---------- Edit in place ---------- */

function handleFilterClick(event) {
  const button = event.target.closest("[data-filter]");
  if (!button) return;

  activeFilter = button.dataset.filter;
  editingId = null;
  updateFilterControls();
  renderTasks();
}

function updateFilterControls() {
  for (const button of filterButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  }
}

function handleClearCompleted() {
  const completed = tasks.filter((task) => task.done).length;
  if (completed === 0) return;

  const message = `Clear ${completed} completed task${plural(completed)}? This can't be undone.`;
  if (!window.confirm(message)) return;

  editingId = null;
  tasks = removeCompleted(tasks);
  clearStatus();
  const saved = saveTasks();
  renderTasks();
  input.focus();
  if (saved) {
    showStatus(`Cleared ${completed} completed task${plural(completed)}.`, "success");
  }
}

function handleEditClick(event) {
  const editBtn = event.target.closest(".task__edit");
  if (editBtn) {
    openEdit(editBtn.closest(".task").dataset.id);
    return;
  }

  const cancelBtn = event.target.closest(".task__cancel");
  if (cancelBtn) {
    cancelEdit(cancelBtn.closest(".task").dataset.id);
  }
}

function handleEditSubmit(event) {
  const editor = event.target.closest(".task__editor");
  if (!editor) return;
  event.preventDefault();

  const row = editor.closest(".task");
  const id = row.dataset.id;
  const editInput = editor.querySelector(".task__editor-input");
  const updated = updateTaskText(tasks, id, editInput.value);
  if (!updated) {
    editInput.setAttribute("aria-invalid", "true");
    showStatus(EMPTY_EDIT_MESSAGE, "error");
    editInput.focus();
    return;
  }

  const updatedTask = updated.find((task) => task.id === id);
  tasks = updated;
  editingId = null;
  if (statusEl.textContent === EMPTY_EDIT_MESSAGE) clearStatus();
  const saved = saveTasks();

  const newRow = buildTaskElement(updatedTask);
  row.replaceWith(newRow);
  updateEmptyState();
  newRow.querySelector(".task__edit")?.focus();

  if (saved) showStatus("Task updated.", "success");
}

function openEdit(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;

  if (statusEl.textContent === EMPTY_EDIT_MESSAGE) clearStatus();
  if (editingId !== null && editingId !== id) {
    const previousTask = tasks.find((item) => item.id === editingId);
    editingId = null;
    if (previousTask) replaceTaskRow(previousTask);
  }
  editingId = id;
  replaceTaskRow(task);
  const editInput = findRow(id)?.querySelector(".task__editor-input");
  editInput?.focus();
  editInput?.select();
}

function cancelEdit(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;

  editingId = null;
  if (statusEl.textContent === EMPTY_EDIT_MESSAGE) clearStatus();
  replaceTaskRow(task);
  findRow(id)?.querySelector(".task__edit")?.focus();
}

function handleEditKeydown(event) {
  if (event.key !== "Escape") return;

  const editor = event.target.closest(".task__editor");
  if (!editor) return;
  event.preventDefault();
  cancelEdit(editor.closest(".task").dataset.id);
}

function handleEditInput(event) {
  const editInput = event.target.closest(".task__editor-input");
  if (!editInput) return;

  editInput.removeAttribute("aria-invalid");
  if (statusEl.textContent === EMPTY_EDIT_MESSAGE) clearStatus();
}

function findRow(id) {
  return Array.from(list.querySelectorAll(".task")).find((row) => row.dataset.id === id);
}

function replaceTaskRow(task) {
  findRow(task.id)?.replaceWith(buildTaskElement(task));
}

/* ---------- Rendering ---------- */

function renderTasks() {
  list.replaceChildren(...filterTasks(tasks, activeFilter).map(buildTaskElement));
  updateEmptyState();
}

function buildTaskElement(task) {
  const row = document.createElement("li");
  row.className = task.done ? "task task--done" : "task";
  row.dataset.id = task.id;

  if (editingId === task.id) {
    row.classList.add("task--editing");

    const editor = document.createElement("form");
    editor.className = "task__editor";
    editor.noValidate = true;

    const editLabel = document.createElement("label");
    editLabel.className = "sr-only";
    editLabel.htmlFor = `edit-${task.id}`;
    editLabel.textContent = `Edit task: ${task.text}`;

    const editInput = document.createElement("input");
    editInput.id = `edit-${task.id}`;
    editInput.type = "text";
    editInput.className = "task__editor-input";
    editInput.value = task.text;
    editInput.maxLength = MAX_TASK_LENGTH;
    editInput.setAttribute("autocomplete", "off");

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "btn btn--primary task__save";
    saveBtn.textContent = "Save";
    saveBtn.setAttribute("aria-label", `Save "${task.text}"`);

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn task__cancel";
    cancelBtn.textContent = "Cancel";
    cancelBtn.setAttribute("aria-label", `Cancel editing "${task.text}"`);

    editor.append(editLabel, editInput, saveBtn, cancelBtn);
    row.append(editor);
    return row;
  }

  const label = document.createElement("label");
  label.className = "task__label";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task__checkbox";
  checkbox.checked = task.done;

  const text = document.createElement("span");
  text.className = "task__text";
  text.textContent = task.text;

  label.append(checkbox, text);

  const actions = document.createElement("div");
  actions.className = "task__actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "task__edit";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit "${task.text}"`);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "task__delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("aria-label", `Delete "${task.text}"`);

  actions.append(editBtn, deleteBtn);
  row.append(label, actions);
  return row;
}

function updateEmptyState() {
  const visible = filterTasks(tasks, activeFilter);
  emptyState.hidden = visible.length > 0;
  if (tasks.length === 0) {
    emptyState.textContent = "No tasks yet. Add your first one above.";
  } else if (activeFilter === "active") {
    emptyState.textContent = "No active tasks. Everything is done.";
  } else if (activeFilter === "done") {
    emptyState.textContent = "No completed tasks yet.";
  } else {
    emptyState.textContent = "No tasks match this filter.";
  }
  updateRemainingCount();
  updateClearCompletedButton();
}

function updateRemainingCount() {
  const remaining = countRemaining(tasks);
  remainingCountEl.textContent = `${remaining} task${plural(remaining)} left`;
}

function updateClearCompletedButton() {
  const completed = tasks.filter((task) => task.done).length;
  if (document.activeElement === clearCompletedBtn && completed === 0) {
    input.focus();
  }
  clearCompletedBtn.disabled = completed === 0;
  clearCompletedBtn.textContent =
    completed > 0 ? `Clear completed (${completed})` : "Clear completed";
}

/* ---------- Export / import ---------- */

function handleExport() {
  const payload = buildExportPayload(tasks);

  const blob = new Blob([JSON.stringify(payload, null, 2) + "\n"], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `project-checklist-${localDateStamp()}.json`;
  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showStatus(`Exported ${tasks.length} task${plural(tasks.length)}.`, "success");
}

async function handleImport(event) {
  const file = importInput.files && importInput.files[0];
  importInput.value = "";
  if (!file) return;

  clearStatus();

  if (file.size > MAX_IMPORT_BYTES) {
    showStatus("That file is too large. Imports must be 1 MB or smaller.", "error");
    return;
  }

  let raw;
  try {
    raw = await file.text();
  } catch {
    showStatus("Couldn't read that file. Please try again.", "error");
    return;
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    showStatus("That file isn't valid JSON.", "error");
    return;
  }

  const result = parseImport(data);
  if (!result.ok) {
    showStatus(
      result.error === "unsupported-version"
        ? "That checklist export uses a version this app doesn't support."
        : result.error === "too-many-tasks"
          ? `That checklist has too many tasks. Imports must contain ${MAX_TASKS} tasks or fewer.`
          : "That file doesn't look like a checklist export.",
      "error",
    );
    return;
  }

  const imported = result.tasks;
  const incoming = imported.length;
  const current = tasks.length;
  const message =
    current > 0
      ? `Replace your current ${current} task${plural(current)} with ${incoming} imported task${plural(incoming)}?`
      : `Import ${incoming} task${plural(incoming)}?`;

  if (!window.confirm(message)) {
    showStatus("Import cancelled.", "info");
    return;
  }

  tasks = imported;
  editingId = null;
  const saved = saveTasks();
  renderTasks();

  if (saved) {
    showStatus(`Imported ${incoming} task${plural(incoming)}.`, "success");
  } else {
    showStatus(
      `Imported ${incoming} task${plural(incoming)}, but couldn't save to this browser's storage. Export a copy before closing this tab.`,
      "error",
    );
  }
}

/* ---------- Storage ---------- */

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function reportLoadIssue() {
  if (loaded.issue === "unavailable") {
    showStatus(
      "Couldn't access this browser's storage. Changes may be lost on reload.",
      "error",
    );
    return;
  }

  if (loaded.issue !== "unreadable") return;

  const backedUp = backupUnreadableData(storage, loaded.raw);
  showStatus(
    backedUp
      ? "Saved tasks couldn't be read. The unreadable data was backed up before any new changes are saved."
      : "Saved tasks couldn't be read. New changes may overwrite them.",
    "error",
  );
}

/**
 * Saves the current tasks and surfaces storage failures.
 * Returns true when the write succeeded.
 */
function saveTasks() {
  const saved = writeTasks(storage, tasks);
  if (!saved) {
    showStatus(SAVE_ERROR_MESSAGE, "error");
  }
  return saved;
}

function handleStorageSync(event) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;

  if (event.key === null || event.newValue === null) {
    tasks = [];
    editingId = null;
    clearStatus();
    renderTasks();
    return;
  }

  const incoming = parseStoredTasks(event.newValue);
  if (!incoming) {
    showStatus(
      "Another tab saved data this app couldn't read. Your current tasks were kept.",
      "error",
    );
    return;
  }

  tasks = incoming;
  editingId = null;
  clearStatus();
  renderTasks();
}

/* ---------- Status message ---------- */

function showStatus(message, tone = "info") {
  clearTimeout(statusTimer);
  statusEl.textContent = message;
  statusEl.dataset.tone = tone;

  if (tone !== "error") {
    statusTimer = setTimeout(clearStatus, STATUS_TIMEOUT_MS);
  }
}

function clearStatus() {
  clearTimeout(statusTimer);
  statusEl.textContent = "";
  delete statusEl.dataset.tone;
}

/* ---------- Helpers ---------- */

function localDateStamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function plural(count) {
  return count === 1 ? "" : "s";
}
