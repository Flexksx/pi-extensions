import { roundedBorder, verticalDivider } from "#tui-design-tokens";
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
  const fill = roundedBorder.horizontal.repeat(
    Math.max(0, room - visibleWidth(clipped) - TITLE_SLACK),
  );
  const left = `${roundedBorder.topLeft}${roundedBorder.horizontal}${clipped}${fill}`;
  if (frame.kind === "single") {
    return palette.tone("border", `${left}${roundedBorder.topRight}`);
  }
  const right = roundedBorder.horizontal.repeat(frame.right);
  return palette.tone(
    "border",
    `${left}${verticalDivider.topJunction}${right}${roundedBorder.topRight}`,
  );
};

export const bottomRow = (frame: VisibleFrame, palette: Palette): string => {
  if (frame.kind === "single") {
    const line = `${roundedBorder.bottomLeft}${roundedBorder.horizontal.repeat(frame.inner)}${roundedBorder.bottomRight}`;
    return palette.tone("border", line);
  }
  const left = roundedBorder.horizontal.repeat(frame.left);
  const right = roundedBorder.horizontal.repeat(frame.right);
  return palette.tone(
    "border",
    `${roundedBorder.bottomLeft}${left}${verticalDivider.bottomJunction}${right}${roundedBorder.bottomRight}`,
  );
};

const cellOf = (frame: SingleFrame, text: string): string => {
  return `${SPACE}${padCell(text, frame.inner - CELL_PADDING * 2)}${SPACE}`;
};

export const singleRow = (frame: SingleFrame, text: string, palette: Palette): string => {
  const edge = palette.tone("border", roundedBorder.vertical);
  return `${edge}${cellOf(frame, text)}${edge}`;
};

export const splitRow = (
  frame: SplitFrame,
  left: string,
  right: string,
  palette: Palette,
): string => {
  const edge = palette.tone("border", roundedBorder.vertical);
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
