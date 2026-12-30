import { describe, expect, it } from "vitest";
import {
  EXPORT_VERSION,
  MAX_TASKS,
  MAX_TASK_LENGTH,
  buildExportPayload,
  countRemaining,
  createTask,
  filterTasks,
  getAddTaskError,
  getTaskStats,
  matchesTask,
  parseImport,
  parseTasks,
  removeCompleted,
  setTaskDone,
  updateTaskText,
} from "../src/tasks.js";

function makeTasks(count) {
  return Array.from({ length: count }, (_, index) => ({ text: `Task ${index}`, done: false }));
}

describe("createTask", () => {
  it("trims text and creates an undone task with a unique id", () => {
    const first = createTask("  Ship the release  ");
    const second = createTask("Ship the release");

    expect(first).toMatchObject({ text: "Ship the release", done: false });
    expect(first.id).toEqual(expect.any(String));
    expect(first.id.length).toBeGreaterThan(0);
    expect(first.id).not.toBe(second.id);
  });

  it("caps text at MAX_TASK_LENGTH", () => {
    const task = createTask("x".repeat(MAX_TASK_LENGTH + 25));

    expect(task.text).toHaveLength(MAX_TASK_LENGTH);
  });

  it("does not split a surrogate pair when truncating", () => {
    const prefix = "a".repeat(MAX_TASK_LENGTH - 1);
    const task = createTask(`${prefix}😀`);

    expect(task.text).toBe(prefix);
    expect(task.text).toHaveLength(MAX_TASK_LENGTH - 1);
  });

  it("returns null for empty, whitespace-only, or non-string input", () => {
    expect(createTask("")).toBeNull();
    expect(createTask("   ")).toBeNull();
    expect(createTask(null)).toBeNull();
    expect(createTask(42)).toBeNull();
  });
});

describe("updateTaskText", () => {
  const tasks = [
    { id: "first", text: "First", done: false },
    { id: "second", text: "Second", done: true },
  ];

  it("trims and updates only the matching task without mutating the input", () => {
    const updated = updateTaskText(tasks, "first", "  Renamed task  ");

    expect(updated).toEqual([
      { id: "first", text: "Renamed task", done: false },
      { id: "second", text: "Second", done: true },
    ]);
    expect(updated).not.toBe(tasks);
    expect(updated[0]).not.toBe(tasks[0]);
    expect(tasks[0].text).toBe("First");
  });

  it("preserves id and done state", () => {
    const updated = updateTaskText(tasks, "second", "Still done");

    expect(updated[1]).toEqual({ id: "second", text: "Still done", done: true });
  });

  it("caps text at MAX_TASK_LENGTH without splitting surrogate pairs", () => {
    const prefix = "a".repeat(MAX_TASK_LENGTH - 1);
    const updated = updateTaskText(tasks, "first", `${prefix}😀extra`);

    expect(updated[0].text).toBe(prefix);
    expect(updated[0].text).toHaveLength(MAX_TASK_LENGTH - 1);
  });

  it("returns null for blank, non-string, unknown-id, or invalid input", () => {
    expect(updateTaskText(tasks, "first", "")).toBeNull();
    expect(updateTaskText(tasks, "first", "   ")).toBeNull();
    expect(updateTaskText(tasks, "first", null)).toBeNull();
    expect(updateTaskText(tasks, "missing", "Renamed")).toBeNull();
    expect(updateTaskText(tasks, "", "Renamed")).toBeNull();
    expect(updateTaskText(null, "first", "Renamed")).toBeNull();
  });

  it("preserves non-matching task object references (findIndex + slice)", () => {
    const updated = updateTaskText(tasks, "first", "Renamed");
    expect(updated[1]).toBe(tasks[1]);
  });
});

describe("setTaskDone", () => {
  const tasks = [
    { id: "first", text: "First", done: false },
    { id: "second", text: "Second", done: true },
  ];

  it("updates only the matching task's done state without mutating the input", () => {
    const updated = setTaskDone(tasks, "first", true);

    expect(updated).toEqual([
      { id: "first", text: "First", done: true },
      { id: "second", text: "Second", done: true },
    ]);
    expect(updated).not.toBe(tasks);
    expect(updated[0]).not.toBe(tasks[0]);
    expect(tasks[0].done).toBe(false);

    const unchecked = setTaskDone(tasks, "second", false);
    expect(unchecked[1]).toEqual({ id: "second", text: "Second", done: false });
    expect(tasks[1].done).toBe(true);
  });

  it("returns null for unknown ids, invalid ids, non-boolean state, or invalid input", () => {
    expect(setTaskDone(tasks, "missing", true)).toBeNull();
    expect(setTaskDone(tasks, "", true)).toBeNull();
    expect(setTaskDone(tasks, null, true)).toBeNull();
    expect(setTaskDone(tasks, "first", "true")).toBeNull();
    expect(setTaskDone(tasks, "first", 1)).toBeNull();
    expect(setTaskDone(null, "first", true)).toBeNull();
  });

  it("preserves non-matching task object references (findIndex + slice)", () => {
    const updated = setTaskDone(tasks, "first", true);
    expect(updated[1]).toBe(tasks[1]);
  });
});

describe("getTaskStats", () => {
  it("returns zero counts for empty or non-array input", () => {
    expect(getTaskStats([])).toEqual({ total: 0, completed: 0, remaining: 0 });
    expect(getTaskStats(null)).toEqual({ total: 0, completed: 0, remaining: 0 });
    expect(getTaskStats({ length: 2 })).toEqual({ total: 0, completed: 0, remaining: 0 });
  });

  it("counts total, completed, and remaining tasks without mutating input", () => {
    const tasks = [
      { id: "1", text: "One", done: false },
      { id: "2", text: "Two", done: true },
      { id: "3", text: "Three", done: false },
      { id: "4", text: "Four", done: true },
    ];
    const snapshot = structuredClone(tasks);

    expect(getTaskStats(tasks)).toEqual({ total: 4, completed: 2, remaining: 2 });
    expect(getTaskStats(tasks).remaining).toBe(countRemaining(tasks));
    expect(tasks).toEqual(snapshot);
  });

  it("handles many tasks", () => {
    const tasks = makeTasks(25).map((task, index) => ({
      ...task,
      id: String(index),
      done: index % 5 === 0,
    }));

    expect(getTaskStats(tasks)).toEqual({ total: 25, completed: 5, remaining: 20 });
  });
});

describe("getAddTaskError", () => {
  it("classifies empty, whitespace-only, or non-string input as empty", () => {
    expect(getAddTaskError("", 0)).toBe("empty");
    expect(getAddTaskError("   ", 0)).toBe("empty");
    expect(getAddTaskError(null, 0)).toBe("empty");
    expect(getAddTaskError(42, 0)).toBe("empty");
  });

  it("allows non-empty text below the task limit", () => {
    expect(getAddTaskError("Ship it", 0)).toBeNull();
    expect(getAddTaskError("  Ship it  ", MAX_TASKS - 1)).toBeNull();
  });

  it("reports limit at or above MAX_TASKS", () => {
    expect(getAddTaskError("One more", MAX_TASKS)).toBe("limit");
    expect(getAddTaskError("One more", MAX_TASKS + 1)).toBe("limit");
  });

  it("reports empty before limit when the list is full", () => {
    expect(getAddTaskError("   ", MAX_TASKS)).toBe("empty");
  });
});

describe("parseTasks", () => {
  it("normalizes an exported object and regenerates unique ids", () => {
    const parsed = parseTasks({
      version: EXPORT_VERSION,
      tasks: [
        { id: "stored-id", text: "  First  ", done: true },
        { text: "Second", done: false },
      ],
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ text: "First", done: true });
    expect(parsed[1]).toMatchObject({ text: "Second", done: false });
    expect(parsed[0].id).not.toBe("stored-id");
    expect(new Set(parsed.map((task) => task.id)).size).toBe(2);
  });

  it("accepts a plain array and an object without a version", () => {
    expect(parseTasks([{ text: "Plain array", done: false }])).toEqual([
      { id: expect.any(String), text: "Plain array", done: false },
    ]);
    expect(parseTasks({ tasks: [{ text: "No version", done: true }] })).toEqual([
      { id: expect.any(String), text: "No version", done: true },
    ]);
  });

  it("accepts empty lists", () => {
    expect(parseTasks([])).toEqual([]);
    expect(parseTasks({ tasks: [] })).toEqual([]);
    expect(parseTasks({ version: EXPORT_VERSION, tasks: [] })).toEqual([]);
  });

  it("trims and caps item text", () => {
    const parsed = parseTasks([{ text: `  ${"y".repeat(MAX_TASK_LENGTH + 10)}  `, done: false }]);

    expect(parsed[0].text).toHaveLength(MAX_TASK_LENGTH);
    expect(parsed[0].text.startsWith(" ")).toBe(false);
  });

  it("does not split a surrogate pair when truncating item text", () => {
    const prefix = "a".repeat(MAX_TASK_LENGTH - 1);
    const parsed = parseTasks([{ text: `${prefix}😀`, done: false }]);

    expect(parsed[0].text).toBe(prefix);
  });

  it("accepts up to MAX_TASKS and rejects larger lists", () => {
    expect(parseTasks(makeTasks(MAX_TASKS))).toHaveLength(MAX_TASKS);
    expect(parseTasks(makeTasks(MAX_TASKS + 1))).toBeNull();
  });

  it("only treats boolean true as done", () => {
    const parsed = parseTasks([
      { text: "true", done: true },
      { text: "string true", done: "true" },
      { text: "one", done: 1 },
      { text: "missing" },
      { text: "false", done: false },
    ]);

    expect(parsed.map((task) => task.done)).toEqual([true, false, false, false, false]);
  });

  it.each([
    ["null", null],
    ["a string", "tasks"],
    ["an object with no tasks", {}],
    ["non-array tasks", { tasks: "not an array" }],
    ["a null entry", [null]],
    ["an array entry", [[]]],
    ["missing text", [{ done: false }]],
    ["non-string text", [{ text: 42 }]],
    ["blank text", [{ text: "   " }]],
    ["unsupported version", { version: 2, tasks: [] }],
    ["string version", { version: "1", tasks: [] }],
  ])("rejects %s", (_label, input) => {
    expect(parseTasks(input)).toBeNull();
  });
});

describe("countRemaining", () => {
  it("returns 0 for empty or non-array input", () => {
    expect(countRemaining([])).toBe(0);
    expect(countRemaining(null)).toBe(0);
    expect(countRemaining({ length: 2 })).toBe(0);
  });

  it("counts a single incomplete or completed task", () => {
    expect(countRemaining([{ id: "1", text: "Open", done: false }])).toBe(1);
    expect(countRemaining([{ id: "1", text: "Done", done: true }])).toBe(0);
  });

  it("counts only incomplete tasks in a mixed list", () => {
    const tasks = [
      { id: "1", text: "One", done: false },
      { id: "2", text: "Two", done: true },
      { id: "3", text: "Three", done: false },
      { id: "4", text: "Four", done: true },
    ];

    expect(countRemaining(tasks)).toBe(2);
    expect(tasks.map((task) => task.done)).toEqual([false, true, false, true]);
  });

  it("counts many incomplete tasks", () => {
    expect(countRemaining(makeTasks(25))).toBe(25);
  });
});

describe("parseImport", () => {
  it("returns normalized tasks for a valid export or plain array", () => {
    const fromExport = parseImport({
      version: EXPORT_VERSION,
      tasks: [{ text: "Imported", done: true }],
    });
    const fromArray = parseImport([{ text: "Plain", done: false }]);

    expect(fromExport).toEqual({
      ok: true,
      tasks: [{ id: expect.any(String), text: "Imported", done: true }],
    });
    expect(fromArray).toEqual({
      ok: true,
      tasks: [{ id: expect.any(String), text: "Plain", done: false }],
    });
  });

  it("classifies unsupported versions separately", () => {
    expect(parseImport({ version: 2, tasks: [{ text: "Future", done: false }] })).toEqual({
      ok: false,
      error: "unsupported-version",
    });
  });

  it("classifies lists above MAX_TASKS separately", () => {
    expect(parseImport(makeTasks(MAX_TASKS + 1))).toEqual({
      ok: false,
      error: "too-many-tasks",
    });
    expect(parseImport({ version: 2, tasks: makeTasks(MAX_TASKS + 1) })).toEqual({
      ok: false,
      error: "unsupported-version",
    });
  });

  it("classifies malformed input as invalid", () => {
    expect(parseImport(null)).toEqual({ ok: false, error: "invalid" });
    expect(parseImport({ tasks: "nope" })).toEqual({ ok: false, error: "invalid" });
    expect(parseImport([{ text: "" }])).toEqual({ ok: false, error: "invalid" });
  });

  it("keeps version/list/item error precedence and normalizes like parseTasks", () => {
    expect(parseImport({ version: 2, tasks: "nope" })).toEqual({
      ok: false,
      error: "unsupported-version",
    });
    expect(
      parseImport({ version: EXPORT_VERSION, tasks: [...makeTasks(MAX_TASKS + 1), { text: "" }] }),
    ).toEqual({ ok: false, error: "too-many-tasks" });
    expect(
      parseImport({
        version: EXPORT_VERSION,
        tasks: [{ text: "Fine", done: true }, { text: "   " }],
      }),
    ).toEqual({ ok: false, error: "invalid" });
    expect(parseImport({ version: EXPORT_VERSION, tasks: "nope" })).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(parseImport([])).toEqual({ ok: true, tasks: [] });
    expect(parseImport({ tasks: [] })).toEqual({ ok: true, tasks: [] });
    expect(parseImport([{ text: "  Trim me  ", done: "true" }])).toEqual({
      ok: true,
      tasks: [{ id: expect.any(String), text: "Trim me", done: false }],
    });
  });
});

describe("removeCompleted", () => {
  it("returns an empty array for non-arrays and empty lists", () => {
    expect(removeCompleted(null)).toEqual([]);
    expect(removeCompleted("tasks")).toEqual([]);
    expect(removeCompleted([])).toEqual([]);
  });

  it("keeps incomplete tasks in order without mutating the input", () => {
    const tasks = [
      { id: "1", text: "Done", done: true },
      { id: "2", text: "Open", done: false },
      { id: "3", text: "Also done", done: true },
      { id: "4", text: "Still open", done: false },
    ];
    const snapshot = structuredClone(tasks);

    const result = removeCompleted(tasks);

    expect(result).toEqual([
      { id: "2", text: "Open", done: false },
      { id: "4", text: "Still open", done: false },
    ]);
    expect(result).not.toBe(tasks);
    expect(tasks).toEqual(snapshot);
  });

  it("returns a new copy when none are completed and an empty list when all are completed", () => {
    const open = [{ id: "1", text: "Open", done: false }];
    const done = [{ id: "1", text: "Done", done: true }];

    expect(removeCompleted(open)).toEqual(open);
    expect(removeCompleted(open)).not.toBe(open);
    expect(removeCompleted(done)).toEqual([]);
  });
});

describe("matchesTask", () => {
  const activeTask = { id: "1", text: "Write Release Notes", done: false };
  const doneTask = { id: "2", text: "Review release notes", done: true };

  it("matches status filters and query text case-insensitively after trimming", () => {
    expect(matchesTask(activeTask, "all", "  release NOTES  ")).toBe(true);
    expect(matchesTask(doneTask, "done", "RELEASE")).toBe(true);
    expect(matchesTask(activeTask, "active", "notes")).toBe(true);
    expect(matchesTask(activeTask, "done", "notes")).toBe(false);
    expect(matchesTask(doneTask, "active", "notes")).toBe(false);
    expect(matchesTask(activeTask, "all", "missing")).toBe(false);
  });

  it("treats empty, whitespace, or non-string queries as no search text", () => {
    expect(matchesTask(activeTask, "all", "")).toBe(true);
    expect(matchesTask(activeTask, "all", "   ")).toBe(true);
    expect(matchesTask(activeTask, "all", null)).toBe(true);
    expect(matchesTask(doneTask, "done", undefined)).toBe(true);
  });

  it("rejects unknown filters and malformed tasks", () => {
    expect(matchesTask(activeTask, "someday")).toBe(false);
    expect(matchesTask(null, "all")).toBe(false);
    expect(matchesTask({ id: "1", text: 42, done: false }, "all")).toBe(false);
  });

  it("treats query punctuation literally", () => {
    const task = { id: "1", text: "Ship v1.2 (final) [C++]", done: false };
    expect(matchesTask(task, "all", "(FINAL)")).toBe(true);
    expect(matchesTask(task, "all", "[c++]")).toBe(true);
    expect(matchesTask(task, "all", "v1x2")).toBe(false);
  });
});

describe("filterTasks", () => {
  const tasks = [
    { id: "1", text: "Active one", done: false },
    { id: "2", text: "Done one", done: true },
    { id: "3", text: "Active two", done: false },
  ];

  it("returns a new array with all tasks for all and invalid input", () => {
    const all = filterTasks(tasks, "all");

    expect(all).toEqual(tasks);
    expect(all).not.toBe(tasks);
    expect(filterTasks(null, "all")).toEqual([]);
    expect(filterTasks("not an array", "active")).toEqual([]);
  });

  it("filters active and done tasks while preserving order", () => {
    expect(filterTasks(tasks, "active").map((task) => task.id)).toEqual(["1", "3"]);
    expect(filterTasks(tasks, "done").map((task) => task.id)).toEqual(["2"]);
  });

  it("returns an empty list for an unknown filter", () => {
    expect(filterTasks(tasks, "someday")).toEqual([]);
  });

  it("combines status filters with a trimmed case-insensitive search query", () => {
    const mixed = [
      { id: "1", text: "Write release notes", done: false },
      { id: "2", text: "Buy milk", done: false },
      { id: "3", text: "Read RELEASE plan", done: true },
    ];
    const snapshot = structuredClone(mixed);

    expect(filterTasks(mixed, "all", "  release ").map((task) => task.id)).toEqual(["1", "3"]);
    expect(filterTasks(mixed, "active", "release").map((task) => task.id)).toEqual(["1"]);
    expect(filterTasks(mixed, "done", "release").map((task) => task.id)).toEqual(["3"]);
    expect(filterTasks(mixed, "done", "milk")).toEqual([]);
    expect(filterTasks(mixed, "all", "missing")).toEqual([]);
    expect(filterTasks(mixed, "all")).toEqual(mixed);
    expect(mixed).toEqual(snapshot);
  });

  it("matches the exported single-row predicate for every filter and query shape", () => {
    const mixed = [
      { id: "1", text: "Write release notes", done: false },
      { id: "2", text: "Buy milk", done: false },
      { id: "3", text: "Read RELEASE plan", done: true },
      { id: "4", text: "Release order", done: true },
      null,
      { id: "5", text: 42, done: false },
    ];
    const queries = ["", "   ", "RELEASE", "  release notes ", "missing", null, undefined, 42];

    for (const filter of ["all", "active", "done", "someday"]) {
      for (const query of queries) {
        expect(filterTasks(mixed, filter, query)).toEqual(
          mixed.filter((task) => matchesTask(task, filter, query)),
        );
      }
    }
    expect(filterTasks(mixed)).toEqual(
      mixed.filter((task) => matchesTask(task)),
    );
    expect(filterTasks(mixed, "all", null)).toEqual(
      mixed.filter((task) => matchesTask(task, "all", null)),
    );
  });
});

describe("buildExportPayload", () => {
  it("exports version, timestamp, and only text/done for each task", () => {
    const tasks = [
      { id: "internal-1", text: "Write plan", done: true },
      { id: "internal-2", text: "Ship it", done: false },
    ];
    const payload = buildExportPayload(tasks, new Date("2026-12-30T12:34:56.000Z"));

    expect(payload).toEqual({
      version: EXPORT_VERSION,
      exportedAt: "2026-12-30T12:34:56.000Z",
      tasks: [
        { text: "Write plan", done: true },
        { text: "Ship it", done: false },
      ],
    });
    expect(payload.tasks.map((task) => Object.keys(task))).toEqual([
      ["text", "done"],
      ["text", "done"],
    ]);
  });
});
