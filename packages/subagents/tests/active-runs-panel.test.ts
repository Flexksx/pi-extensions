import assert from "node:assert/strict";
import { test } from "node:test";

import { renderActiveRuns } from "../src/ui/active-runs/index.ts";

const theme = {
  fg(_color: string, text: string) {
    return text;
  },
};

const startingRun = (number: number) => {
  return {
    id: `run-${number}`,
    title: "trace-parser",
    task: "Trace the parser",
    kind: "starting",
  } as const;
};

test("renderActiveRuns_no active runs_shows no lines", () => {
  assert.deepEqual(renderActiveRuns([], theme, 80), []);
  return;
});

test("renderActiveRuns_two runs_shows only bullet lines in registry order", () => {
  const lines = renderActiveRuns(
    [{ ...startingRun(1), kind: "running", progress: "Reading" }, startingRun(2)],
    theme,
    80,
  );

  assert.deepEqual(lines, ["• trace-parser (run-1): Reading", "• trace-parser (run-2): starting"]);
  return;
});

test("renderActiveRuns_overflow_uses the third line for the remaining count", () => {
  const lines = renderActiveRuns(
    [startingRun(2), startingRun(3), startingRun(4), startingRun(5), startingRun(6)],
    theme,
    80,
  );

  assert.deepEqual(lines, [
    "• trace-parser (run-2): starting",
    "• trace-parser (run-3): starting",
    "  +3 more",
  ]);
  return;
});
