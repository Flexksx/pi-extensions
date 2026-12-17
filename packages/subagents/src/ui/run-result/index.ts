import { truncateToVisualLines } from "@earendil-works/pi-coding-agent";
import { truncateToWidth } from "@earendil-works/pi-tui";

import { sanitizeTerminalLine } from "../shared/terminal-text.ts";

import type { Theme } from "@earendil-works/pi-coding-agent";
import type { Component } from "@earendil-works/pi-tui";

const PREVIEW_ROWS = 2;
const PREVIEW_BRANCH = "└ ";
const PREVIEW_INDENT = "  ";

const reportExcerpt = (statusLine: string | undefined, content: string): string => {
  const prefix = `${statusLine}:`;
  if (!statusLine || !content.startsWith(prefix)) {
    return "";
  }
  return content
    .slice(prefix.length)
    .split("\n")
    .map((line) => {
      return sanitizeTerminalLine(line).trim();
    })
    .filter(Boolean)
    .join("\n");
};

export const renderRunResult = (
  statusLine: string | undefined,
  content: string,
  theme: Pick<Theme, "bold" | "fg">,
): Component => {
  const label = theme.fg("accent", theme.bold("⦁ subagent"));
  const heading = statusLine ? `${label} ${sanitizeTerminalLine(statusLine)}` : label;
  const excerpt = reportExcerpt(statusLine, content);

  return {
    render(width) {
      const rows = [truncateToWidth(heading, width)];
      const previewWidth = width - PREVIEW_INDENT.length;
      if (previewWidth < 1 || excerpt === "") {
        return rows;
      }
      const { visualLines } = truncateToVisualLines(
        excerpt,
        PREVIEW_ROWS,
        previewWidth,
        0,
        "start",
      );
      return rows.concat(
        visualLines.map((line, index) => {
          const prefix = index === 0 ? PREVIEW_BRANCH : PREVIEW_INDENT;
          return theme.fg("muted", `${prefix}${line.trimEnd()}`);
        }),
      );
    },
    invalidate() {
      return undefined;
    },
  };
};
