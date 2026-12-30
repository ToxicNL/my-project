import { test } from "vitest";
import {
  EXPORT_VERSION,
  filterTasks,
  getTaskStats,
  matchesTask,
  parseImport,
  parseTasks,
  setTaskDone,
  updateTaskText,
} from "../src/tasks.js";

// Keep hot references local so module-runner getters do not skew results.
const _filterTasks = filterTasks;
const _matchesTask = matchesTask;
const _setTaskDone = setTaskDone;
const _updateTaskText = updateTaskText;
const _getTaskStats = getTaskStats;
const _parseTasks = parseTasks;
const _parseImport = parseImport;

const tasks = Array.from({ length: 1000 }, (_, index) => ({
  id: `task-${index}`,
  text: `Task ${index} project detail`,
  done: index % 5 === 0,
}));
const targetId = "task-500";
const importData = {
  version: EXPORT_VERSION,
  exportedAt: "2026-12-30T00:00:00.000Z",
  tasks: tasks.map(({ text, done }) => ({ text, done })),
};
const importJson = JSON.stringify(importData);
const options = { iterations: 100, time: 500 };

let sink;

test("filterTasks and matchesTask", async ({ bench }) => {
  await bench.compare(
    bench("filterTasks all", () => {
      sink = _filterTasks(tasks, "all", "");
    }),
    bench("filterTasks active", () => {
      sink = _filterTasks(tasks, "active", "");
    }),
    bench("filterTasks narrow query", () => {
      sink = _filterTasks(tasks, "all", "  TASK 999 ");
    }),
    bench("filterTasks all-match query", () => {
      sink = _filterTasks(tasks, "all", "task");
    }),
    bench("matchesTask single row", () => {
      sink = _matchesTask(tasks[0], "all", "  TASK 0 ");
    }),
    options,
  );
});

test("task mutations and stats", async ({ bench }) => {
  await bench.compare(
    bench("setTaskDone", () => {
      sink = _setTaskDone(tasks, targetId, true);
    }),
    bench("updateTaskText", () => {
      sink = _updateTaskText(tasks, targetId, "Updated task text");
    }),
    bench("getTaskStats", () => {
      sink = _getTaskStats(tasks);
    }),
    options,
  );
});

test("parsing and import classification", async ({ bench }) => {
  await bench.compare(
    bench("parseTasks", () => {
      sink = _parseTasks(importData);
    }),
    bench("parseImport", () => {
      sink = _parseImport(importData);
    }),
    bench("parseImport (JSON string)", () => {
      sink = _parseImport(JSON.parse(importJson));
    }),
    options,
  );
});

void sink;
