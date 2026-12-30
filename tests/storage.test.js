import { describe, expect, it } from "vitest";
import {
  BACKUP_KEY,
  STORAGE_KEY,
  backupUnreadableData,
  loadTasks,
  parseStoredTasks,
  saveTasks,
} from "../src/storage.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

describe("parseStoredTasks", () => {
  it("parses valid stored JSON", () => {
    const raw = JSON.stringify([{ id: "old", text: "Saved task", done: true }]);

    expect(parseStoredTasks(raw)).toEqual([
      { id: expect.any(String), text: "Saved task", done: true },
    ]);
  });

  it("returns null for invalid JSON, invalid shapes, and non-strings", () => {
    expect(parseStoredTasks("{broken")).toBeNull();
    expect(parseStoredTasks(JSON.stringify({ tasks: "nope" }))).toBeNull();
    expect(parseStoredTasks(JSON.stringify({ version: 2, tasks: [] }))).toBeNull();
    expect(parseStoredTasks(null)).toBeNull();
    expect(parseStoredTasks(undefined)).toBeNull();
  });
});

describe("loadTasks", () => {
  it("reports no data when the key is missing", () => {
    expect(loadTasks(memoryStorage())).toEqual({ tasks: [], issue: null, raw: null });
  });

  it("loads and normalizes valid stored data", () => {
    const raw = JSON.stringify([{ id: "stored", text: "  First  ", done: true }]);
    const result = loadTasks(memoryStorage({ [STORAGE_KEY]: raw }));

    expect(result).toEqual({
      tasks: [{ id: expect.any(String), text: "First", done: true }],
      issue: null,
      raw,
    });
  });

  it("keeps raw unreadable data and flags the issue", () => {
    const raw = "{broken";
    expect(loadTasks(memoryStorage({ [STORAGE_KEY]: raw }))).toEqual({
      tasks: [],
      issue: "unreadable",
      raw,
    });

    const wrongShape = JSON.stringify({ tasks: "nope" });
    expect(loadTasks(memoryStorage({ [STORAGE_KEY]: wrongShape }))).toEqual({
      tasks: [],
      issue: "unreadable",
      raw: wrongShape,
    });
  });

  it("reports unavailable when storage is missing or reading throws", () => {
    expect(loadTasks(null)).toEqual({ tasks: [], issue: "unavailable", raw: null });

    const blocked = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {},
    };
    expect(loadTasks(blocked)).toEqual({ tasks: [], issue: "unavailable", raw: null });
  });
});

describe("saveTasks", () => {
  it("writes a JSON array and returns true", () => {
    const storage = memoryStorage();
    const tasks = [{ id: "1", text: "New task", done: false }];

    expect(saveTasks(storage, tasks)).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify(tasks));
  });

  it("can save an empty list", () => {
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify([{ text: "Old", done: false }]) });

    expect(saveTasks(storage, [])).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBe("[]");
  });

  it("returns false when storage is missing or writing throws", () => {
    expect(saveTasks(null, [])).toBe(false);

    const full = {
      getItem: () => null,
      setItem() {
        throw new Error("quota");
      },
    };
    expect(saveTasks(full, [{ id: "1", text: "Task", done: false }])).toBe(false);
  });
});

describe("backupUnreadableData", () => {
  it("preserves unreadable raw data before a later save overwrites the key", () => {
    const raw = "{broken";
    const storage = memoryStorage({ [STORAGE_KEY]: raw });
    const loaded = loadTasks(storage);

    expect(backupUnreadableData(storage, loaded.raw)).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(raw);

    const replacement = [{ id: "new", text: "Replacement", done: false }];
    expect(saveTasks(storage, replacement)).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify(replacement));
    expect(storage.getItem(BACKUP_KEY)).toBe(raw);
  });

  it("preserves an existing backup with different unreadable data", () => {
    const storage = memoryStorage({ [BACKUP_KEY]: "{first" });

    expect(backupUnreadableData(storage, "{second")).toBe(false);
    expect(storage.getItem(BACKUP_KEY)).toBe("{first");
  });

  it("treats an identical existing backup as already saved", () => {
    const storage = memoryStorage({ [BACKUP_KEY]: "{broken" });

    expect(backupUnreadableData(storage, "{broken")).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe("{broken");
  });

  it("returns false when the backup cannot be written", () => {
    expect(backupUnreadableData(null, "{broken")).toBe(false);

    const full = {
      getItem: () => null,
      setItem() {
        throw new Error("quota");
      },
    };
    expect(backupUnreadableData(full, "{broken")).toBe(false);
    expect(backupUnreadableData(memoryStorage(), null)).toBe(false);
  });
});
