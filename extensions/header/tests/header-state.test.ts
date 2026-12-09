import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dormantHeader,
  HeaderClosed,
  HeaderNotLive,
  type HeaderState,
  reduceHeader,
} from "../src/header-state.ts";
import { parityStatus } from "./support/fakes.ts";

const live = (): HeaderState => {
  return reduceHeader(dormantHeader, { kind: "session-started", status: parityStatus });
};

test("a started session becomes live and idle", () => {
  const state = live();
  assert.equal(state.kind, "live");
  assert.deepEqual(state.kind === "live" ? state.activity : null, { kind: "idle" });
});

test("a status change keeps the current activity", () => {
  const working = reduceHeader(live(), { kind: "work-started" });
  const changed = reduceHeader(working, { kind: "status-changed", status: parityStatus });
  assert.deepEqual(changed.kind === "live" ? changed.activity : null, {
    kind: "working",
    tick: 0,
  });
  assert.deepEqual(changed.kind === "live" ? changed.status : null, parityStatus);
});

test("starting work sets the tick to zero", () => {
  const state = reduceHeader(live(), { kind: "work-started" });
  assert.deepEqual(state.kind === "live" ? state.activity : null, {
    kind: "working",
    tick: 0,
  });
});

test("a tick advances the spinner", () => {
  const started = reduceHeader(live(), { kind: "work-started" });
  const ticked = reduceHeader(started, { kind: "work-ticked" });
  assert.deepEqual(ticked.kind === "live" ? ticked.activity : null, {
    kind: "working",
    tick: 1,
  });
});

test("a stale tick leaves an idle header idle", () => {
  const state = reduceHeader(live(), { kind: "work-ticked" });
  assert.deepEqual(state.kind === "live" ? state.activity : null, { kind: "idle" });
});

test("settling returns the header to idle", () => {
  const started = reduceHeader(live(), { kind: "work-started" });
  const settled = reduceHeader(started, { kind: "work-settled" });
  assert.deepEqual(settled.kind === "live" ? settled.activity : null, { kind: "idle" });
});

test("a session replaced by another session becomes live again and idle", () => {
  const started = reduceHeader(live(), { kind: "work-started" });
  const replaced = reduceHeader(started, { kind: "session-started", status: parityStatus });
  assert.deepEqual(replaced.kind === "live" ? replaced.activity : null, { kind: "idle" });
});

test("work before the session starts is rejected", () => {
  assert.throws(() => {
    reduceHeader(dormantHeader, { kind: "work-started" });
  }, HeaderNotLive);
});

test("a status change before the session starts is rejected", () => {
  assert.throws(() => {
    reduceHeader(dormantHeader, { kind: "status-changed", status: parityStatus });
  }, HeaderNotLive);
});

test("ending a dormant session closes it", () => {
  assert.deepEqual(reduceHeader(dormantHeader, { kind: "session-ended" }), { kind: "closed" });
});

test("an event after the session ended is rejected", () => {
  const closed = reduceHeader(live(), { kind: "session-ended" });
  assert.throws(() => {
    reduceHeader(closed, { kind: "work-settled" });
  }, HeaderClosed);
  assert.throws(() => {
    reduceHeader(closed, { kind: "session-ended" });
  }, HeaderClosed);
});
