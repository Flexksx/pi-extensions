import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatEffort,
  formatModelSubtitle,
  formatSpend,
  formatTokens,
  formatUsage,
  renderGauge,
} from "../src/format.ts";
import { knownUsage, spendOf, unknownUsage } from "../src/status.ts";
import { plainPalette } from "./support/fakes.ts";

import type { Palette } from "../src/palette.ts";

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

const tonePalette: Palette = {
  tone: (tone, text) => {
    return `<${tone}>${text}</${tone}>`;
  },
  emphasis: (text) => {
    return text;
  },
};

test("an unknown gauge prints empty cells and dashes", () => {
  assert.equal(renderGauge(unknownUsage, plainPalette), "░░░░░░░░░░ --");
});

test("a gauge prints filled cells, empty cells and the percent", () => {
  assert.equal(renderGauge(knownUsage(21.375, 100), plainPalette), "██░░░░░░░░ 21%");
});

test("a gauge fills ten cells at full usage", () => {
  assert.equal(renderGauge(knownUsage(100, 100), plainPalette), "██████████ 100%");
});

test("a gauge rounds its fill to the nearest cell", () => {
  assert.equal(renderGauge(knownUsage(4, 100), plainPalette), "░░░░░░░░░░ 4%");
});

test("a gauge changes tone at sixty and eighty-five percent", () => {
  assert.match(renderGauge(knownUsage(59.9, 100), tonePalette), /<safe>/);
  assert.match(renderGauge(knownUsage(60, 100), tonePalette), /<caution>/);
  assert.match(renderGauge(knownUsage(84.9, 100), tonePalette), /<caution>/);
  assert.match(renderGauge(knownUsage(85, 100), tonePalette), /<danger>/);
});

test("a gauge caps its fill above full usage", () => {
  assert.equal(renderGauge(knownUsage(120, 100), plainPalette), "██████████ 120%");
});
