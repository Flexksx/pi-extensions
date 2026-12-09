import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

import { bottomRow, singleFrameOf, singleRow, titleOf, topRow } from "./box.ts";
import { formatModelSubtitle, formatSpend, formatUsage, gaugeOf, renderGauge } from "./format.ts";
import type { Activity, LiveHeader } from "./header-state.ts";
import type { Palette } from "./palette.ts";
import { percentOf } from "./status.ts";

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const IDLE_GLYPH = "◆";
const COLUMN_GAP = 2;
const MIN_GAP = 1;

export const activityGlyph = (activity: Activity): string => {
  if (activity.kind === "idle") {
    return IDLE_GLYPH;
  }
  return SPINNER_FRAMES[activity.tick % SPINNER_FRAMES.length];
};

const joinRow = (left: string, right: string, width: number): string => {
  if (visibleWidth(left) + visibleWidth(right) + MIN_GAP > width) {
    return truncateToWidth(left, width);
  }
  const gap = Math.max(MIN_GAP, width - visibleWidth(left) - visibleWidth(right));
  return `${left}${" ".repeat(gap)}${right}`;
};

export const renderStrip = (
  header: LiveHeader,
  palette: Palette,
  version: string,
  width: number,
): string[] => {
  const frame = singleFrameOf(width);
  if (frame.kind === "hidden") {
    return [];
  }
  const { status } = header;
  const glyphTone = header.activity.kind === "working" ? "accent" : "dim";
  const glyph = palette.tone(glyphTone, activityGlyph(header.activity));
  const model = `${glyph} ${palette.emphasis(status.model.name)}${palette.tone(
    "muted",
    ` · ${formatModelSubtitle(status.model)}`,
  )}`;
  const gauge = renderGauge(gaugeOf(percentOf(status.usage)), palette);
  const usage = `${gauge}${" ".repeat(COLUMN_GAP)}${palette.tone("dim", formatUsage(status.usage))}`;
  const spend = `${palette.tone("dim", formatSpend(status.spend))}${" ".repeat(
    COLUMN_GAP,
  )}${palette.tone("dim", status.directory)}`;
  const cellWidth = Math.max(1, frame.inner - 2);
  return [
    topRow(frame, titleOf(version), palette),
    singleRow(frame, model, palette),
    singleRow(frame, joinRow(usage, spend, cellWidth), palette),
    bottomRow(frame, palette),
  ];
};
