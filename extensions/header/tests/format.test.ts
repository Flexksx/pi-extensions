import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatEffort,
  formatModelSubtitle,
  formatSpend,
  formatTokens,
  formatUsage,
  gaugeOf,
  InvalidPercent,
  renderGauge,
} from "../src/format.ts";
import { knownUsage, spendOf, unknownUsage } from "../src/status.ts";
import { plainPalette } from "./support/fakes.ts";

test("token counts stay exact below one thousand", () => {
  assert.equal(formatTokens(0), "0");
  assert.equal(formatTokens(999), "999");
});

test("token counts carry one decimal below ten thousand", () => {
  assert.equal(formatTokens(1000), "1k");
  assert.equal(formatTokens(1500), "1.5k");
});

test("token counts round upwards from ten thousand", () => {
  assert.equal(formatTokens(9999), "10k");
  assert.equal(formatTokens(10_000), "10k");
  assert.equal(formatTokens(42750), "43k");
  assert.equal(formatTokens(200_000), "200k");
});

test("a known usage prints tokens over the window", () => {
  assert.equal(formatUsage(knownUsage(42750, 200_000)), "43k/200k");
});

test("an unknown usage prints the unknown glyph", () => {
  assert.equal(formatUsage(unknownUsage), "…");
});

test("a spend prints dollars with two decimals", () => {
  assert.equal(formatSpend(spendOf(1.734)), "$1.73");
  assert.equal(formatSpend(spendOf(0)), "$0.00");
});

test("an available effort prints its level", () => {
  assert.equal(formatEffort({ kind: "available", level: "medium" }), "effort:medium");
});

test("an unavailable effort prints the unknown glyph", () => {
  assert.equal(formatEffort({ kind: "unavailable" }), "effort:—");
});

test("the model subtitle joins effort and provider", () => {
  const subtitle = formatModelSubtitle({
    name: "Claude Sonnet 4.5",
    provider: "anthropic",
    effort: { kind: "available", level: "medium" },
  });
  assert.equal(subtitle, "effort:medium · anthropic");
});

const reading = (percent: number) => {
  const gauge = gaugeOf(percent);
  if (gauge.kind !== "reading") {
    throw new Error(`expected a reading for ${percent}`);
  }
  return gauge;
};

test("a gauge has no reading without a percent", () => {
  assert.deepEqual(gaugeOf(null), { kind: "unknown" });
});

test("a gauge fills ten cells at full usage", () => {
  assert.equal(reading(100).filled, 10);
});

test("a gauge rounds its fill to the nearest cell", () => {
  assert.deepEqual(reading(21.375), {
    kind: "reading",
    percent: 21.375,
    filled: 2,
    tone: "safe",
  });
  assert.deepEqual(reading(4), { kind: "reading", percent: 4, filled: 0, tone: "safe" });
});

test("a gauge changes tone at sixty and eighty-five percent", () => {
  assert.equal(reading(59.9).tone, "safe");
  assert.equal(reading(60).tone, "caution");
  assert.equal(reading(84.9).tone, "caution");
  assert.equal(reading(85).tone, "danger");
});

test("a gauge caps its fill above full usage", () => {
  assert.equal(reading(120).filled, 10);
  assert.equal(reading(120).percent, 120);
});

test("a gauge rejects a negative percent", () => {
  assert.throws(() => gaugeOf(-1), InvalidPercent);
});

test("a gauge rejects a non-finite percent", () => {
  assert.throws(() => gaugeOf(Number.NaN), InvalidPercent);
});

test("an unknown gauge prints empty cells and dashes", () => {
  assert.equal(renderGauge(gaugeOf(null), plainPalette), "░░░░░░░░░░ --");
});

test("a reading prints filled cells, empty cells and the percent", () => {
  assert.equal(renderGauge(gaugeOf(21.375), plainPalette), "██░░░░░░░░ 21%");
});
