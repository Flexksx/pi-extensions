import { horizontalDivider, roundedBorder } from "#tui-design-tokens";
import { truncateToWidth } from "@earendil-works/pi-tui";

const BORDER_COLUMNS = 2;
const MIN_FRAMED_WIDTH = 4;
export const BROWSER_FRAME_ROWS = 3;

type BrowserFrame =
  | { readonly kind: "plain"; readonly contentWidth: number }
  | { readonly kind: "framed"; readonly contentWidth: number };

export const getBrowserFrame = (width: number): BrowserFrame => {
  if (width < MIN_FRAMED_WIDTH) {
    return { kind: "plain", contentWidth: width };
  }
  return { kind: "framed", contentWidth: width - BORDER_COLUMNS };
};

export const renderBrowserFrame = (
  frame: BrowserFrame,
  lines: readonly string[],
  maxHeight: number,
  styleBorder: (text: string) => string,
): string[] => {
  if (frame.kind === "plain" || lines.length + BROWSER_FRAME_ROWS > maxHeight) {
    return [...lines];
  }
  const footer = lines.at(-1);
  if (footer === undefined) {
    return [];
  }
  const horizontal = roundedBorder.horizontal.repeat(frame.contentWidth);
  const divider = horizontalDivider.horizontal.repeat(frame.contentWidth);
  const edge = styleBorder(roundedBorder.vertical);
  const enclose = (line: string): string => {
    return `${edge}${truncateToWidth(line, frame.contentWidth, "", true)}${edge}`;
  };
  return [
    styleBorder(`${roundedBorder.topLeft}${horizontal}${roundedBorder.topRight}`),
    ...lines.slice(0, -1).map(enclose),
    styleBorder(`${horizontalDivider.leftJunction}${divider}${horizontalDivider.rightJunction}`),
    enclose(footer),
    styleBorder(`${roundedBorder.bottomLeft}${horizontal}${roundedBorder.bottomRight}`),
  ];
};
