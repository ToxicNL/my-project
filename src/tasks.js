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

  let found = false;
  const updated = tasks.map((task) => {
    if (task.id !== id) return task;
    found = true;
    return { ...task, text };
  });
  return found ? updated : null;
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
  if (isPlainObject(data) && Object.hasOwn(data, "version") && data.version !== EXPORT_VERSION) {
    return null;
  }

  const rawList = getTaskList(data);
  if (!rawList || rawList.length > MAX_TASKS) return null;

  const parsed = [];
  for (const item of rawList) {
    if (!isPlainObject(item) || typeof item.text !== "string") return null;

    const text = truncateText(item.text.trim());
    if (!text) return null;

    parsed.push({
      id: makeId(),
      text,
      done: item.done === true,
    });
  }
  return parsed;
}

/**
 * Classifies import input so the UI can explain why imports fail.
 * Returns { ok: true, tasks } or
 * { ok: false, error: "unsupported-version" | "too-many-tasks" | "invalid" }.
 */
export function parseImport(data) {
  if (isPlainObject(data) && Object.hasOwn(data, "version") && data.version !== EXPORT_VERSION) {
    return { ok: false, error: "unsupported-version" };
  }

  const rawList = getTaskList(data);
  if (rawList && rawList.length > MAX_TASKS) {
    return { ok: false, error: "too-many-tasks" };
  }

  const tasks = parseTasks(data);
  return tasks ? { ok: true, tasks } : { ok: false, error: "invalid" };
}

export function countRemaining(tasks) {
  if (!Array.isArray(tasks)) return 0;
  return tasks.filter((task) => !task.done).length;
}

export function removeCompleted(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks.filter((task) => !task.done);
}

export function filterTasks(tasks, filter = "all") {
  if (!Array.isArray(tasks)) return [];
  if (filter === "all") return tasks.slice();
  if (filter === "active") return tasks.filter((task) => !task.done);
  if (filter === "done") return tasks.filter((task) => task.done);
  return [];
}

export function buildExportPayload(tasks, now = new Date()) {
  return {
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    tasks: tasks.map(({ text, done }) => ({ text, done })),
  };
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
