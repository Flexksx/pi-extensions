import {
  bottomRow,
  type Frame,
  type SingleFrame,
  singleFrameOf,
  singleRow,
  SPLIT_WIDTH,
  splitFrameOf,
  splitRow,
  titleOf,
  topRow,
  trailingTrimmed,
  type VisibleFrame,
} from "./box.ts";
import { formatModelSubtitle, formatSpend, formatUsage, gaugeOf, renderGauge } from "./format.ts";
import type { LiveHeader } from "./header-state.ts";
import type { Palette } from "./palette.ts";
import { percentOf } from "./status.ts";

const CARD_TOP_MARGIN = 4;
const ART_WIDTH = 19;
const COMMAND_WIDTH = 11;
const TIPS = [
  ["/model", "switch model mid-session"],
  ["/tree", "browse this session's branches"],
  ["/compact", "summarize to free context"],
  ["/export", "write the session to HTML"],
] as const;
const PI_ART = [
  "██████████████████",
  " ████        ████ ",
  " ████        ████ ",
  " ████        ████ ",
  " ████        ████ ",
  " ████        ████▄",
].map((line) => line.padEnd(ART_WIDTH, " "));

interface CardRow {
  readonly left: string;
  readonly right: string;
}

const cardFrameOf = (width: number): Frame =>
  width < SPLIT_WIDTH ? singleFrameOf(width) : splitFrameOf(width);

const tipRow = (palette: Palette, tip: readonly [string, string]): string => {
  const [command, description] = tip;
  return `${palette.tone("accent", command.padEnd(COMMAND_WIDTH, " "))}${palette.tone(
    "dim",
    description,
  )}`;
};

const cardRows = (header: LiveHeader, palette: Palette): CardRow[] => {
  const { status } = header;
  const gauge = renderGauge(gaugeOf(percentOf(status.usage)), palette);
  const usageText = palette.tone("dim", formatUsage(status.usage));
  const greeting = palette.emphasis(`${status.greeting.period}, ${status.greeting.name}`);
  const art = PI_ART.map((line) => palette.tone("accent", line));
  return [
    { left: greeting, right: palette.tone("dim", "Context") },
    { left: "", right: `${gauge} ${usageText}` },
    { left: art[0], right: palette.tone("dim", formatSpend(status.spend)) },
    { left: art[1], right: "" },
    { left: art[2], right: palette.tone("dim", "Tips") },
    { left: art[3], right: tipRow(palette, TIPS[0]) },
    { left: art[4], right: tipRow(palette, TIPS[1]) },
    { left: art[5], right: tipRow(palette, TIPS[2]) },
    { left: "", right: tipRow(palette, TIPS[3]) },
    { left: palette.emphasis(status.model.name), right: "" },
    { left: palette.tone("muted", formatModelSubtitle(status.model)), right: "" },
    { left: palette.tone("dim", status.directory), right: "" },
  ];
};

const stackedRows = (frame: SingleFrame, rows: readonly CardRow[], palette: Palette): string[] => {
  const left = rows.map((row) => singleRow(frame, row.left, palette));
  const right = trailingTrimmed(rows.map((row) => row.right)).map((text) =>
    singleRow(frame, text, palette),
  );
  return [...left, singleRow(frame, "", palette), ...right];
};

const bodyRows = (frame: VisibleFrame, rows: readonly CardRow[], palette: Palette): string[] => {
  if (frame.kind === "single") {
    return stackedRows(frame, rows, palette);
  }
  return rows.map((row) => splitRow(frame, row.left, row.right, palette));
};

export const renderCard = (
  header: LiveHeader,
  palette: Palette,
  version: string,
  width: number,
): string[] => {
  const frame = cardFrameOf(width);
  if (frame.kind === "hidden") {
    return [];
  }
  const margin = Array.from({ length: CARD_TOP_MARGIN }, () => "");
  const rows = cardRows(header, palette);
  return [
    ...margin,
    topRow(frame, titleOf(version), palette),
    ...bodyRows(frame, rows, palette),
    bottomRow(frame, palette),
  ];
};
