import assert from "node:assert/strict";
import { test } from "node:test";

import { parseSessionId } from "../src/core/session/domain/session-id.ts";

import type { SessionId } from "../src/core/session/domain/session-id.ts";
import type { Brand } from "../src/core/shared/domain/brand.ts";

type AssertTrue<Condition extends true> = Condition;

export type SessionIdRejectsOtherBrands = AssertTrue<
  Brand<string, "RunId"> extends SessionId ? false : true
>;

test("a session ID preserves its opaque value", () => {
  assert.equal(parseSessionId("session/42"), "session/42");
});

test("a session ID rejects whitespace-only input", () => {
  assert.throws(() => {
    return parseSessionId(" \t ");
  }, new RangeError("Session ID must be nonblank"));
});
