import { truncateToWidth } from "@earendil-works/pi-tui";

import { sanitizeTerminalLine } from "../shared/terminal-text.ts";

import type { ActiveRunSnapshot, LiveRuns } from "../../runtime/live-runs.ts";
import type { ExtensionUIContext, Theme } from "@earendil-works/pi-coding-agent";

const WIDGET_KEY = "subagents-active";
const MAX_VISIBLE_RUNS = 2;

const getRunActivity = (run: ActiveRunSnapshot): string => {
  if (run.kind === "running") {
    return run.progress;
  }
  return run.kind;
};

export const renderActiveRuns = (
  runs: readonly ActiveRunSnapshot[],
  theme: Pick<Theme, "fg">,
  width: number,
): string[] => {
  const rows = runs.slice(0, MAX_VISIBLE_RUNS).map((run) => {
    const text = sanitizeTerminalLine(`• ${run.title} (${run.id}): ${getRunActivity(run)}`);
    return truncateToWidth(theme.fg("accent", text), width);
  });
  const remaining = runs.length - rows.length;
  if (remaining > 0) {
    rows.push(truncateToWidth(theme.fg("dim", `  +${remaining} more`), width));
  }
  return rows;
};

export const mountActiveRunsPanel = (ui: ExtensionUIContext, runs: LiveRuns): void => {
  ui.setWidget(WIDGET_KEY, (tui, theme) => {
    const unsubscribe = runs.subscribe(() => {
      tui.requestRender();
    });
    return {
      render(width: number): string[] {
        return renderActiveRuns(runs.listActive(), theme, width);
      },
      invalidate() {
        return undefined;
      },
      dispose() {
        unsubscribe();
      },
    };
  });
};
