import assert from "node:assert/strict";
import { test } from "node:test";

import {
  greetingOf,
  InvalidHour,
  InvalidSpend,
  InvalidUsage,
  knownUsage,
  percentOf,
  spendOf,
  unknownUsage,
} from "../src/status.ts";

test("a known usage derives its percent", () => {
  assert.equal(percentOf(knownUsage(42_750, 200_000)), 21.375);
});

test("an unknown usage has no percent", () => {
  assert.equal(percentOf(unknownUsage), null);
});

test("a known usage rejects a window of zero", () => {
  assert.throws(() => {
    knownUsage(42_000, 0);
  }, InvalidUsage);
});

test("a known usage rejects a negative window", () => {
  assert.throws(() => {
    knownUsage(42_000, -1);
  }, InvalidUsage);
});

test("a known usage rejects negative tokens", () => {
  assert.throws(() => {
    knownUsage(-1, 200_000);
  }, InvalidUsage);
});

test("a known usage rejects a non-finite token count", () => {
  assert.throws(() => {
    knownUsage(Number.NaN, 200_000);
  }, InvalidUsage);
});

test("a known usage accepts tokens above the window", () => {
  assert.equal(percentOf(knownUsage(210_000, 200_000)), 105);
});

test("a spend accepts zero and positive amounts", () => {
  assert.equal(spendOf(0).usd, 0);
  assert.equal(spendOf(1.25).usd, 1.25);
});

test("a spend rejects a negative amount", () => {
  assert.throws(() => {
    spendOf(-0.01);
  }, InvalidSpend);
});

test("a spend rejects a non-finite amount", () => {
  assert.throws(() => {
    spendOf(Number.POSITIVE_INFINITY);
  }, InvalidSpend);
});

test("a greeting follows the hour boundaries", () => {
  assert.equal(greetingOf(0, "Ana").period, "morning");
  assert.equal(greetingOf(11, "Ana").period, "morning");
  assert.equal(greetingOf(12, "Ana").period, "afternoon");
  assert.equal(greetingOf(17, "Ana").period, "afternoon");
  assert.equal(greetingOf(18, "Ana").period, "evening");
  assert.equal(greetingOf(23, "Ana").period, "evening");
});

test("a greeting keeps the operator name", () => {
  assert.equal(greetingOf(9, "Flexksx").name, "Flexksx");
});

test("a greeting rejects hours outside the day", () => {
  assert.throws(() => {
    greetingOf(-1, "Ana");
  }, InvalidHour);
  assert.throws(() => {
    greetingOf(24, "Ana");
  }, InvalidHour);
  assert.throws(() => {
    greetingOf(12.5, "Ana");
  }, InvalidHour);
});
