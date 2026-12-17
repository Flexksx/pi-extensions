import assert from "node:assert/strict";
import { test } from "node:test";

import { horizontalDivider, roundedBorder, verticalDivider } from "@flexksx/tui-design-tokens";

test("terminal border and divider tokens cannot be changed by a consumer", () => {
  assert.equal(Object.isFrozen(roundedBorder), true);
  assert.equal(Object.isFrozen(horizontalDivider), true);
  assert.equal(Object.isFrozen(verticalDivider), true);
  return;
});
