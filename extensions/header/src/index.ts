import type { ExtensionAPI, ExtensionContext, Theme } from "@earendil-works/pi-coding-agent";
import { VERSION } from "@earendil-works/pi-coding-agent";

import { renderCard } from "./card.ts";
import { dormantHeader, type HeaderEvent, type HeaderState, reduceHeader } from "./header-state.ts";
import { type Palette, paletteOf } from "./palette.ts";
import { type Operator, readOperator, readSessionStatus } from "./session.ts";
import { renderStrip } from "./strip.ts";

const FRAME_INTERVAL_MS = 70;
const STRIP_MAX_ROWS = 4;
const STRIP_MIN_HEIGHT = 14;

export default (pi: ExtensionAPI) => {
  let state: HeaderState = dormantHeader;
  let operator: Operator | undefined;
  let context: ExtensionContext | undefined;
  let redraw: (() => void) | undefined;
  let closeStrip: (() => void) | undefined;
  let ticker: ReturnType<typeof setInterval> | undefined;

  const dispatch = (event: HeaderEvent) => {
    state = reduceHeader(state, event);
    redraw?.();
  };

  const dispatchIfLive = (event: HeaderEvent): boolean => {
    if (state.kind !== "live") {
      return false;
    }
    dispatch(event);
    return true;
  };

  const stopTicker = () => {
    if (!ticker) {
      return;
    }
    clearInterval(ticker);
    ticker = undefined;
  };

  const startTicker = () => {
    if (ticker) {
      return;
    }
    ticker = setInterval(() => {
      return dispatch({ kind: "work-ticked" });
    }, FRAME_INTERVAL_MS);
  };

  const refresh = (next: ExtensionContext) => {
    if (!operator) {
      return;
    }
    context = next;
    const status = readSessionStatus(next, operator, new Date());
    dispatchIfLive({ kind: "status-changed", status });
  };

  const paletteIn = (theme: Theme): Palette => {
    return paletteOf(context?.ui.theme ?? theme);
  };

  const renderHeader = (palette: Palette, width: number): string[] => {
    return state.kind === "live" ? renderCard(state, palette, VERSION, width) : [];
  };

  const showCard = (next: ExtensionContext) => {
    next.ui.setHeader((_tui, theme) => {
      return {
        invalidate: () => {
          return undefined;
        },
        render: (width: number) => {
          return renderHeader(paletteIn(theme), width);
        },
      };
    });
  };

  const showStrip = (next: ExtensionContext) => {
    const opened = next.ui.custom(
      (tui, theme, _keybindings, done) => {
        redraw = () => {
          return tui.requestRender();
        };
        closeStrip = () => {
          return done(undefined);
        };
        return {
          invalidate: () => {
            return undefined;
          },
          dispose() {
            redraw = undefined;
          },
          render: (width: number) => {
            return state.kind === "live"
              ? renderStrip(state, paletteIn(theme), VERSION, width)
              : [];
          },
        };
      },
      {
        overlay: true,
        overlayOptions: () => {
          return {
            anchor: "top-left",
            width: "100%",
            row: 0,
            margin: 0,
            maxHeight: STRIP_MAX_ROWS,
            nonCapturing: true,
            visible: (_width: number, height: number) => {
              return height >= STRIP_MIN_HEIGHT;
            },
          };
        },
      },
    );
    void opened.catch((error: unknown) => {
      next.ui.notify(`header strip failed: ${String(error)}`, "error");
    });
  };

  pi.on("session_start", async (_event, next) => {
    if (next.mode !== "tui") {
      return;
    }
    context = next;
    operator = readOperator();
    dispatch({
      kind: "session-started",
      status: readSessionStatus(next, operator, new Date()),
    });
    showCard(next);
    showStrip(next);
  });

  pi.on("agent_start", async () => {
    if (dispatchIfLive({ kind: "work-started" })) {
      startTicker();
    }
  });

  pi.on("agent_settled", async (_event, next) => {
    stopTicker();
    dispatchIfLive({ kind: "work-settled" });
    refresh(next);
  });

  pi.on("agent_end", async (_event, next) => {
    return refresh(next);
  });
  pi.on("turn_end", async (_event, next) => {
    return refresh(next);
  });
  pi.on("message_end", async (_event, next) => {
    return refresh(next);
  });
  pi.on("session_compact", async (_event, next) => {
    return refresh(next);
  });
  pi.on("model_select", async (_event, next) => {
    return refresh(next);
  });
  pi.on("thinking_level_select", async (_event, next) => {
    return refresh(next);
  });

  pi.on("session_shutdown", async () => {
    stopTicker();
    closeStrip?.();
    closeStrip = undefined;
    redraw = undefined;
    if (state.kind !== "closed") {
      dispatch({ kind: "session-ended" });
    }
    context = undefined;
    operator = undefined;
  });
};
