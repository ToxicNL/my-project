import { parseTasks } from "./tasks.js";

export const STORAGE_KEY = "project-checklist:v1";
export const BACKUP_KEY = "project-checklist:v1:backup";

/**
 * Parses and normalizes a raw localStorage value.
 * Returns null when the value is not valid stored checklist data.
 */
export function parseStoredTasks(raw) {
  if (typeof raw !== "string") return null;

  try {
    return parseTasks(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Returns { tasks, issue, raw } where issue is:
 * - null: loaded or nothing stored
 * - "unreadable": a stored value exists but is invalid
 * - "unavailable": browser storage could not be read
 */
export function loadTasks(storage) {
  if (!storage) return { tasks: [], issue: "unavailable", raw: null };

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { tasks: [], issue: "unavailable", raw: null };
  }

  if (raw == null) return { tasks: [], issue: null, raw: null };

  const tasks = parseStoredTasks(raw);
  if (!tasks) return { tasks: [], issue: "unreadable", raw };

  return { tasks, issue: null, raw };
}

export function saveTasks(storage, tasks) {
  if (!storage) return false;

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}

export function backupUnreadableData(storage, raw) {
  if (!storage || typeof raw !== "string") return false;

  try {
    const existing = storage.getItem(BACKUP_KEY);
    if (existing != null) return existing === raw;

    storage.setItem(BACKUP_KEY, raw);
    return true;
  } catch {
    return false;
  }
}
