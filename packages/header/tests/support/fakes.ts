import { knownUsage, spendOf, unknownUsage } from "../../src/status.ts";

import type { Palette } from "../../src/palette.ts";

export const plainPalette: Palette = {
  tone: (_tone, text) => {
    return text;
  },
  emphasis: (text) => {
    return text;
  },
};

export const parityStatus = {
  greeting: { period: "afternoon" as const, name: "Flexksx" },
  model: {
    name: "Claude Sonnet 4.5",
    provider: "anthropic",
    effort: { kind: "available" as const, level: "medium" },
  },
  usage: knownUsage(42750, 200000),
  spend: spendOf(1.734),
  directory: "/home/someone/Projects/pi-extensions",
};

export const crowdedStatus = {
  greeting: { period: "evening" as const, name: "A".repeat(40) },
  model: {
    name: "M".repeat(60),
    provider: "p".repeat(20),
    effort: { kind: "available" as const, level: "high" },
  },
  usage: knownUsage(199999, 200000),
  spend: spendOf(12345.678),
  directory: `/${"d".repeat(80)}`,
};

export const unknownUsageStatus = {
  ...parityStatus,
  usage: unknownUsage,
};
