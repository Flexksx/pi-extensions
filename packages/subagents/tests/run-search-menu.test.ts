import assert from "node:assert/strict";
import { test } from "node:test";

import { getRunSearchResults, toRunSearchItem } from "../src/ui/run-browser/search-menu.ts";

const older = { id: "run-1", title: "trace-parser", task: "Inspect tokens" };
const newer = { id: "run-2", title: "review-layout", task: "Review the terminal" };

test("getRunSearchResults_empty sources_distinguishes no runs from no matches", () => {
  assert.deepEqual(getRunSearchResults([], "missing"), { kind: "no-runs" });
  assert.deepEqual(getRunSearchResults([toRunSearchItem(older)], "missing"), {
    kind: "no-matches",
  });
  return;
});

test("getRunSearchResults_blank query_prefers newer runs and restores selection by ID", () => {
  const first = toRunSearchItem(older);
  const second = toRunSearchItem(newer);

  assert.deepEqual(getRunSearchResults([first, second], " ", older.id), {
    kind: "matches",
    items: [second, first],
    selectedIndex: 1,
  });
  return;
});

test("getRunSearchResults_query_matches task text and defaults to the first result", () => {
  const first = toRunSearchItem(older);
  const second = toRunSearchItem(newer);

  assert.deepEqual(getRunSearchResults([first, second], "tokens", newer.id), {
    kind: "matches",
    items: [first],
    selectedIndex: 0,
  });
  return;
});
