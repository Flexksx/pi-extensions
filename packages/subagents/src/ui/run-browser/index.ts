import { errorText } from "../../shared/text.ts";
import { RunControlsPanel } from "./controls-panel.ts";
import { BROWSER_FRAME_ROWS, getBrowserFrame, renderBrowserFrame } from "./frame.ts";
import { RunSearchMenu } from "./search-menu.ts";

import type { LiveRuns } from "../../runtime/live-runs.ts";
import type { RunDetailsAction } from "./controls-panel.ts";
import type { ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import type { Component, Focusable } from "@earendil-works/pi-tui";

type BrowserPage =
  | { readonly kind: "search"; readonly panel: RunSearchMenu }
  | { readonly kind: "details"; readonly panel: RunControlsPanel };

const OVERLAY_PERCENT = 85;
const DETAILS_BODY_FRACTION = 0.8;
const DETAILS_RESERVED_ROWS = 3;

export const openRunBrowser = (
  ui: ExtensionUIContext,
  runs: LiveRuns,
  cwd: string,
): Promise<void> => {
  return ui.custom<void>(
    (tui, theme, keys, done) => {
      const viewportHeight = () => {
        const rows = Math.floor(tui.terminal.rows * DETAILS_BODY_FRACTION);
        return Math.max(1, rows - DETAILS_RESERVED_ROWS - BROWSER_FRAME_ROWS);
      };
      const returnToSearch = () => {
        page = { kind: "search", panel: menu };
      };
      const handleDetailsAction = (action: RunDetailsAction) => {
        if (action.kind === "back") {
          returnToSearch();
          return;
        }
        void runs.stop(action.runId).catch((error: unknown) => {
          ui.notify(`Could not stop ${action.runId}: ${errorText(error)}`, "error");
        });
      };
      const menu = new RunSearchMenu(theme, keys, (action) => {
        if (action.kind === "close") {
          done();
          return;
        }
        const run = runs.find(action.runId);
        if (run) {
          page = {
            kind: "details",
            panel: new RunControlsPanel(
              run,
              { theme, tui, cwd },
              keys,
              viewportHeight,
              handleDetailsAction,
            ),
          };
        }
      });
      let page: BrowserPage = { kind: "search", panel: menu };
      menu.updateRuns(runs.listSummaries());
      const unsubscribe = runs.subscribe(() => {
        menu.updateRuns(runs.listSummaries());
        if (page.kind === "details") {
          const run = runs.find(page.panel.runId);
          if (run) {
            page.panel.update(run);
          } else {
            returnToSearch();
          }
        }
        tui.requestRender();
      });
      const browser: Component & Focusable & { dispose(): void } = {
        get focused() {
          return menu.focused;
        },
        set focused(value) {
          menu.focused = value;
        },
        handleInput(data) {
          page.panel.handleInput(data);
          tui.requestRender();
        },
        handleMouse(event) {
          if (page.kind === "details") {
            return page.panel.handleMouse(event);
          }
          return undefined;
        },
        render(width) {
          const frame = getBrowserFrame(width);
          const lines = page.panel.render(frame.contentWidth);
          const maxHeight = Math.floor((tui.terminal.rows * OVERLAY_PERCENT) / 100);
          return renderBrowserFrame(frame, lines, maxHeight, (text) => {
            return theme.fg("border", text);
          });
        },
        invalidate() {
          page.panel.invalidate();
        },
        dispose() {
          unsubscribe();
        },
      };
      return browser;
    },
    {
      overlay: true,
      overlayOptions: { width: `${OVERLAY_PERCENT}%`, maxHeight: `${OVERLAY_PERCENT}%` },
    },
  );
};
