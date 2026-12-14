import assert from "node:assert/strict";
import { test } from "node:test";

import { headerOf, reduceHeader } from "../src/header-state.ts";
import { parityStatus } from "./support/fakes.ts";

test("a new header is idle", () => {
  assert.deepEqual(headerOf(parityStatus), { status: parityStatus, activity: "idle" });
});

test("a status change keeps the activity", () => {
  const working = reduceHeader(headerOf(parityStatus), { kind: "work-started" });
  const changed = reduceHeader(working, { kind: "status-changed", status: parityStatus });
  assert.equal(changed.activity, "working");
  assert.equal(changed.status, parityStatus);
});

test("starting work marks the header working", () => {
  const header = reduceHeader(headerOf(parityStatus), { kind: "work-started" });
  assert.equal(header.activity, "working");
});

test("settling work marks the header idle", () => {
  const working = reduceHeader(headerOf(parityStatus), { kind: "work-started" });
  const settled = reduceHeader(working, { kind: "work-settled" });
  assert.equal(settled.activity, "idle");
});

test("reducing leaves the previous header unchanged", () => {
  const initial = headerOf(parityStatus);
  reduceHeader(initial, { kind: "work-started" });
  assert.equal(initial.activity, "idle");
});
