import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

import type { Palette } from "./palette.ts";

export type HiddenFrame = { readonly kind: "hidden" };
export type SingleFrame = { readonly kind: "single"; readonly inner: number };
export type SplitFrame = {
  readonly kind: "split";
  readonly left: number;
  readonly right: number;
};
export type VisibleFrame = SingleFrame | SplitFrame;
export type Frame = HiddenFrame | VisibleFrame;

export const MIN_TERMINAL_WIDTH = 8;
export const SPLIT_WIDTH = 80;

const LEFT_SHARE = 0.55;
const LEFT_MIN = 24;
const LEFT_MAX = 60;
const DIVIDER_WIDTH = 1;
const EDGE_WIDTH = 2;
const CELL_PADDING = 1;
const TITLE_SLACK = 1;
const EMPTY = "";
const SPACE = " ";
const BOX_TOP_LEFT = "╭";
const BOX_TOP_RIGHT = "╮";
const BOX_BOTTOM_LEFT = "╰";
const BOX_BOTTOM_RIGHT = "╯";
const BOX_HORIZONTAL = "─";
const BOX_VERTICAL = "│";
const BOX_TEE_TOP = "┬";
const BOX_TEE_BOTTOM = "┴";

const hiddenFrame: HiddenFrame = { kind: "hidden" };

export const singleFrameOf = (width: number): SingleFrame | HiddenFrame => {
  if (width < MIN_TERMINAL_WIDTH) {
    return hiddenFrame;
  }
  return { kind: "single", inner: width - EDGE_WIDTH };
};

const splitFrameOf = (width: number): SplitFrame => {
  const inner = width - EDGE_WIDTH;
  const left = Math.min(
    LEFT_MAX,
    Math.max(LEFT_MIN, Math.floor((inner - DIVIDER_WIDTH) * LEFT_SHARE)),
  );
  const right = Math.max(1, inner - left - DIVIDER_WIDTH);
  return { kind: "split", left, right };
};

export const frameForCard = (width: number): Frame => {
  if (width < SPLIT_WIDTH) {
    return singleFrameOf(width);
  }
  return splitFrameOf(width);
};

export const titleOf = (version: string): string => {
  return ` π ${version} `;
};

const padCell = (text: string, width: number): string => {
  const clipped = truncateToWidth(text, Math.max(0, width));
  return clipped + SPACE.repeat(Math.max(0, width - visibleWidth(clipped)));
};

const centreCell = (text: string, width: number): string => {
  const clipped = truncateToWidth(text, Math.max(0, width));
  const slack = Math.max(0, width - visibleWidth(clipped));
  const left = Math.floor(slack / 2);
  return `${SPACE.repeat(left)}${clipped}${SPACE.repeat(slack - left)}`;
};

const clippedTitle = (title: string, room: number): string => {
  return truncateToWidth(title, Math.max(0, room - TITLE_SLACK));
};

export const topRow = (frame: VisibleFrame, title: string, palette: Palette): string => {
  const room = frame.kind === "single" ? frame.inner : frame.left;
  const clipped = clippedTitle(title, room);
  const fill = BOX_HORIZONTAL.repeat(Math.max(0, room - visibleWidth(clipped) - TITLE_SLACK));
  const left = `${BOX_TOP_LEFT}${BOX_HORIZONTAL}${clipped}${fill}`;
  if (frame.kind === "single") {
    return palette.tone("border", `${left}${BOX_TOP_RIGHT}`);
  }
  const right = BOX_HORIZONTAL.repeat(frame.right);
  return palette.tone("border", `${left}${BOX_TEE_TOP}${right}${BOX_TOP_RIGHT}`);
};

export const bottomRow = (frame: VisibleFrame, palette: Palette): string => {
  if (frame.kind === "single") {
    const line = `${BOX_BOTTOM_LEFT}${BOX_HORIZONTAL.repeat(frame.inner)}${BOX_BOTTOM_RIGHT}`;
    return palette.tone("border", line);
  }
  const left = BOX_HORIZONTAL.repeat(frame.left);
  const right = BOX_HORIZONTAL.repeat(frame.right);
  return palette.tone(
    "border",
    `${BOX_BOTTOM_LEFT}${left}${BOX_TEE_BOTTOM}${right}${BOX_BOTTOM_RIGHT}`,
  );
};

const cellOf = (frame: SingleFrame, text: string): string => {
  return `${SPACE}${padCell(text, frame.inner - CELL_PADDING * 2)}${SPACE}`;
};

export const singleRow = (frame: SingleFrame, text: string, palette: Palette): string => {
  const edge = palette.tone("border", BOX_VERTICAL);
  return `${edge}${cellOf(frame, text)}${edge}`;
};

export const splitRow = (
  frame: SplitFrame,
  left: string,
  right: string,
  palette: Palette,
): string => {
  const edge = palette.tone("border", BOX_VERTICAL);
  const leftCell = `${SPACE}${centreCell(left, frame.left - CELL_PADDING * 2)}${SPACE}`;
  const rightCell = `${SPACE}${padCell(right, frame.right - CELL_PADDING * 2)}${SPACE}`;
  return `${edge}${leftCell}${edge}${rightCell}${edge}`;
};

export const trailingTrimmed = (texts: readonly string[]): string[] => {
  let last = texts.length - 1;
  while (last >= 0 && texts[last] === EMPTY) {
    last -= 1;
  }
  return texts.slice(0, last + 1);
};
