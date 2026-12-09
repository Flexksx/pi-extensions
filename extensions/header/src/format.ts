import type { Palette, Tone } from "./palette.ts";
import type { Effort, ModelStatus, Usage } from "./status.ts";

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

export const formatTokens = (count: number): string => {
  if (count < TOKENS_PER_KILO) {
    return `${count}`;
  }
  const kilo = count / TOKENS_PER_KILO;
  if (kilo >= COMPACT_KILO_TOKENS) {
    return `${Math.round(kilo)}k`;
  }
  return `${Number(kilo.toFixed(1))}k`;
};

export const formatUsage = (usage: Usage): string =>
  usage.kind === "unknown"
    ? UNKNOWN_TOKENS_GLYPH
    : `${formatTokens(usage.tokens)}/${formatTokens(usage.window)}`;

export const formatSpend = (spend: { readonly usd: number }): string =>
  `$${spend.usd.toFixed(COST_DECIMALS)}`;

export const formatEffort = (effort: Effort): string =>
  effort.kind === "available" ? `effort:${effort.level}` : `effort:${UNKNOWN_VALUE_GLYPH}`;

export const formatModelSubtitle = (model: ModelStatus): string =>
  `${formatEffort(model.effort)}${MODEL_SUBTITLE_SEPARATOR}${model.provider}`;

export type Gauge =
  | { readonly kind: "unknown" }
  | {
      readonly kind: "reading";
      readonly percent: number;
      readonly filled: number;
      readonly tone: Tone;
    };

export class InvalidPercent extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidPercent";
  }
}

const toneOf = (percent: number): Tone => {
  if (percent >= DANGER_PERCENT) {
    return "danger";
  }
  if (percent >= CAUTION_PERCENT) {
    return "caution";
  }
  return "safe";
};

const filledCellsOf = (percent: number): number =>
  Math.min(GAUGE_CELLS, Math.round((percent / FULL_PERCENT) * GAUGE_CELLS));

export const gaugeOf = (percent: number | null): Gauge => {
  if (percent === null) {
    return { kind: "unknown" };
  }
  if (!Number.isFinite(percent) || percent < 0) {
    throw new InvalidPercent(`percent must be a non-negative number, got ${percent}`);
  }
  return {
    kind: "reading",
    percent,
    filled: filledCellsOf(percent),
    tone: toneOf(percent),
  };
};

export const renderGauge = (gauge: Gauge, palette: Palette): string => {
  if (gauge.kind === "unknown") {
    const empty = palette.tone("dim", EMPTY_CELL.repeat(GAUGE_CELLS));
    return `${empty} ${palette.tone("dim", UNKNOWN_GAUGE_LABEL)}`;
  }
  const filled = palette.tone(gauge.tone, FILLED_CELL.repeat(gauge.filled));
  const empty = palette.tone("dim", EMPTY_CELL.repeat(GAUGE_CELLS - gauge.filled));
  const label = palette.tone(gauge.tone, `${Math.round(gauge.percent)}%`);
  return `${filled}${empty} ${label}`;
};
