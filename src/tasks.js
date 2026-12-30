export const MAX_TASK_LENGTH = 200;
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const EXPORT_VERSION = 1;

export function createTask(rawText) {
  const text = typeof rawText === "string" ? rawText.trim().slice(0, MAX_TASK_LENGTH) : "";
  if (!text) return null;

  return {
    id: makeId(),
    text,
    done: false,
  };
}

/**
 * Accepts either the exported format ({ tasks: [...] }) or a plain array.
 * Returns normalized tasks, or null if the data is not a valid checklist.
 */
export function parseTasks(data) {
  if (isPlainObject(data) && Object.hasOwn(data, "version") && data.version !== EXPORT_VERSION) {
    return null;
  }

  const rawList = Array.isArray(data)
    ? data
    : isPlainObject(data) && Array.isArray(data.tasks)
      ? data.tasks
      : null;

  if (!rawList) return null;

  const parsed = [];
  for (const item of rawList) {
    if (!isPlainObject(item) || typeof item.text !== "string") return null;

    const text = item.text.trim().slice(0, MAX_TASK_LENGTH);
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
 * Classifies import input so the UI can explain why unsupported versions fail.
 * Returns { ok: true, tasks } or { ok: false, error: "unsupported-version" | "invalid" }.
 */
export function parseImport(data) {
  if (isPlainObject(data) && Object.hasOwn(data, "version") && data.version !== EXPORT_VERSION) {
    return { ok: false, error: "unsupported-version" };
  }

  const tasks = parseTasks(data);
  return tasks ? { ok: true, tasks } : { ok: false, error: "invalid" };
}

export function buildExportPayload(tasks, now = new Date()) {
  return {
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    tasks: tasks.map(({ text, done }) => ({ text, done })),
  };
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
