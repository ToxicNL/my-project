export const MAX_TASK_LENGTH = 200;
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const MAX_TASKS = 1000;
export const EXPORT_VERSION = 1;

export function createTask(rawText) {
  const text = typeof rawText === "string" ? truncateText(rawText.trim()) : "";
  if (!text) return null;

  return {
    id: makeId(),
    text,
    done: false,
  };
}

/**
 * Returns a new task list with the matching task's text updated.
 * Returns null when the id is unknown or the new text is empty.
 */
export function updateTaskText(tasks, id, rawText) {
  if (!Array.isArray(tasks) || typeof id !== "string" || !id) return null;

  const text = typeof rawText === "string" ? truncateText(rawText.trim()) : "";
  if (!text) return null;

  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) return null;

  const updated = tasks.slice();
  updated[index] = { ...tasks[index], text };
  return updated;
}

/**
 * Returns a new task list with the matching task's done state updated.
 * Returns null when the id or done value is invalid or the id is unknown.
 */
export function setTaskDone(tasks, id, done) {
  if (
    !Array.isArray(tasks) ||
    typeof id !== "string" ||
    !id ||
    typeof done !== "boolean"
  ) {
    return null;
  }

  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) return null;

  const updated = tasks.slice();
  updated[index] = { ...tasks[index], done };
  return updated;
}

/**
 * Returns why a new task cannot be added, or null when it can.
 * Empty input is reported before the task cap.
 */
export function getAddTaskError(rawText, currentCount = 0) {
  const text = typeof rawText === "string" ? rawText.trim() : "";
  if (!text) return "empty";
  if (currentCount >= MAX_TASKS) return "limit";
  return null;
}

/**
 * Accepts either the exported format ({ tasks: [...] }) or a plain array.
 * Returns normalized tasks, or null if the data is not a valid checklist.
 */
export function parseTasks(data) {
  return parseTaskData(data).tasks ?? null;
}

/**
 * Classifies import input so the UI can explain why imports fail.
 * Returns { ok: true, tasks } or
 * { ok: false, error: "unsupported-version" | "too-many-tasks" | "invalid" }.
 */
export function parseImport(data) {
  const result = parseTaskData(data);
  return result.tasks ? { ok: true, tasks: result.tasks } : { ok: false, error: result.error };
}

export function getTaskStats(tasks) {
  const stats = { total: 0, completed: 0, remaining: 0 };
  if (!Array.isArray(tasks)) return stats;

  for (const task of tasks) {
    stats.total += 1;
    if (task.done) stats.completed += 1;
    else stats.remaining += 1;
  }
  return stats;
}

export function countRemaining(tasks) {
  return getTaskStats(tasks).remaining;
}

export function removeCompleted(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks.filter((task) => !task.done);
}

/**
 * Returns whether a task passes the active filter and search query.
 * The query is trimmed and matched case-insensitively against task text.
 */
export function matchesTask(task, filter = "all", query = "") {
  return taskMatches(task, filter, normalizeQuery(query));
}

export function filterTasks(tasks, filter = "all", query = "") {
  if (!Array.isArray(tasks) || !isValidFilter(filter)) return [];
  const needle = normalizeQuery(query);
  return tasks.filter((task) => taskMatches(task, filter, needle));
}

export function buildExportPayload(tasks, now = new Date()) {
  return {
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    tasks: tasks.map(({ text, done }) => ({ text, done })),
  };
}

function parseTaskData(data) {
  if (isPlainObject(data) && Object.hasOwn(data, "version") && data.version !== EXPORT_VERSION) {
    return { error: "unsupported-version" };
  }

  const rawList = getTaskList(data);
  if (!rawList) return { error: "invalid" };
  if (rawList.length > MAX_TASKS) return { error: "too-many-tasks" };

  const parsed = [];
  for (const item of rawList) {
    if (!isPlainObject(item) || typeof item.text !== "string") {
      return { error: "invalid" };
    }

    const text = truncateText(item.text.trim());
    if (!text) return { error: "invalid" };

    parsed.push({
      id: makeId(),
      text,
      done: item.done === true,
    });
  }
  return { tasks: parsed };
}

function isValidFilter(filter) {
  return filter === "all" || filter === "active" || filter === "done";
}

function taskMatches(task, filter, needle) {
  if (!task || typeof task.text !== "string" || !isValidFilter(filter)) return false;
  if (filter === "active" && task.done) return false;
  if (filter === "done" && !task.done) return false;
  if (!needle) return true;
  return task.text.toLowerCase().includes(needle);
}

function normalizeQuery(query) {
  return typeof query === "string" ? query.trim().toLowerCase() : "";
}

function getTaskList(data) {
  if (Array.isArray(data)) return data;
  if (isPlainObject(data) && Array.isArray(data.tasks)) return data.tasks;
  return null;
}

function truncateText(text) {
  if (text.length <= MAX_TASK_LENGTH) return text;

  let cut = MAX_TASK_LENGTH;
  const last = text.charCodeAt(cut - 1);
  const next = text.charCodeAt(cut);
  if (last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) {
    cut -= 1;
  }
  return text.slice(0, cut);
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
