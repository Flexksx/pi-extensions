import { type Effort, type ModelStatus, percentOf, type Usage } from "./status.ts";

import type { Palette, Tone } from "./palette.ts";

export const UNKNOWN_TOKENS_GLYPH = "…";
export const UNKNOWN_VALUE_GLYPH = "—";

const TOKENS_PER_KILO = 1000;
const COMPACT_KILO_TOKENS = 10;
const COST_DECIMALS = 2;
const GAUGE_CELLS = 10;
const FULL_PERCENT = 100;
const CAUTION_PERCENT = 60;
const DANGER_PERCENT = 85;
const FILLED_CELL = "█";
const EMPTY_CELL = "░";
const UNKNOWN_GAUGE_LABEL = "--";
const MODEL_SUBTITLE_SEPARATOR = " · ";

interface TokenTier {
  readonly below: number;
  readonly render: (count: number) => string;
}

const TOKEN_TIERS: readonly TokenTier[] = [
  {
    below: TOKENS_PER_KILO,
    render: (count) => {
      return `${count}`;
    },
  },
  {
    below: COMPACT_KILO_TOKENS * TOKENS_PER_KILO,
    render: (count) => {
      return `${Number((count / TOKENS_PER_KILO).toFixed(1))}k`;
    },
  },
];

const LAST_TOKEN_TIER: TokenTier = {
  below: Number.POSITIVE_INFINITY,
  render: (count) => {
    return `${Math.round(count / TOKENS_PER_KILO)}k`;
  },
};

export const formatTokens = (count: number): string => {
  const tier =
    TOKEN_TIERS.find((candidate) => {
      return count < candidate.below;
    }) ?? LAST_TOKEN_TIER;
  return tier.render(count);
};

export const formatUsage = (usage: Usage): string => {
  switch (usage.kind) {
    case "unknown":
      return UNKNOWN_TOKENS_GLYPH;
    case "known":
      return `${formatTokens(usage.tokens)}/${formatTokens(usage.window)}`;
  }
};

export const formatSpend = (spend: { readonly usd: number }): string => {
  return `$${spend.usd.toFixed(COST_DECIMALS)}`;
};

export const formatEffort = (effort: Effort): string => {
  switch (effort.kind) {
    case "available":
      return `effort:${effort.level}`;
    case "unavailable":
      return `effort:${UNKNOWN_VALUE_GLYPH}`;
  }
};

export const formatModelSubtitle = (model: ModelStatus): string => {
  return `${formatEffort(model.effort)}${MODEL_SUBTITLE_SEPARATOR}${model.provider}`;
};

interface ToneThreshold {
  readonly minPercent: number;
  readonly tone: Tone;
}

const TONE_THRESHOLDS: readonly ToneThreshold[] = [
  { minPercent: DANGER_PERCENT, tone: "danger" },
  { minPercent: CAUTION_PERCENT, tone: "caution" },
];

const toneOf = (percent: number): Tone => {
  const threshold = TONE_THRESHOLDS.find((candidate) => {
    return percent >= candidate.minPercent;
  });
  return threshold?.tone ?? "safe";
};

const filledCellsOf = (percent: number): number => {
  return Math.min(GAUGE_CELLS, Math.round((percent / FULL_PERCENT) * GAUGE_CELLS));
};

export const renderGauge = (usage: Usage, palette: Palette): string => {
  const percent = percentOf(usage);
  if (percent === null) {
    const empty = palette.tone("dim", EMPTY_CELL.repeat(GAUGE_CELLS));
    return `${empty} ${palette.tone("dim", UNKNOWN_GAUGE_LABEL)}`;
  }
  const tone = toneOf(percent);
  const filled = filledCellsOf(percent);
  const cells = palette.tone(tone, FILLED_CELL.repeat(filled));
  const rest = palette.tone("dim", EMPTY_CELL.repeat(GAUGE_CELLS - filled));
  return `${cells}${rest} ${palette.tone(tone, `${Math.round(percent)}%`)}`;
};
