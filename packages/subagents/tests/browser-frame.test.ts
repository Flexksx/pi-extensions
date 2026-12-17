import assert from "node:assert/strict";
import { test } from "node:test";

import { CURSOR_MARKER, visibleWidth } from "@earendil-works/pi-tui";

import { getBrowserFrame, renderBrowserFrame } from "../src/ui/run-browser/frame.ts";

const unstyled = (text: string): string => {
  return text;
};

test("renderBrowserFrame_search_draws a border and separates the footer", () => {
  const rows = renderBrowserFrame(getBrowserFrame(8), ["Runs", "中", "Esc"], 10, unstyled);

  assert.deepEqual(rows, ["╭──────╮", "│Runs  │", "│中    │", "├──────┤", "│Esc   │", "╰──────╯"]);
  return;
});

test("renderBrowserFrame_focused input_preserves the cursor marker and terminal width", () => {
  const rows = renderBrowserFrame(getBrowserFrame(8), [`中${CURSOR_MARKER}`, "Esc"], 10, unstyled);

  assert.equal(rows.at(1), `│中${CURSOR_MARKER}    │`);
  assert.deepEqual(rows.map(visibleWidth), [8, 8, 8, 8, 8]);
  return;
});

test("renderBrowserFrame_cramped overlay_keeps content without adding border rows", () => {
  const content = ["Run", "Esc"];

  assert.deepEqual(renderBrowserFrame(getBrowserFrame(3), content, 10, unstyled), content);
  assert.deepEqual(renderBrowserFrame(getBrowserFrame(8), content, 4, unstyled), content);
  return;
});
