import assert from "node:assert/strict";
import { test } from "node:test";

import { initTheme } from "@earendil-works/pi-coding-agent";
import {
  getKeybindings,
  ProcessTerminal,
  stripTerminalSequences,
  TuiMainScreen,
} from "@earendil-works/pi-tui";

import {
  getDetailsViewport,
  getRunDetailsBody,
  getStopRunAction,
  keepDetailsOffset,
  RunControlsPanel,
} from "../src/ui/run-browser/controls-panel.ts";

const run = { id: "run-1", title: "trace-parser", task: "Trace the parser" };

const transcriptPanel = () => {
  initTheme("dark", false);
  const tui = new TuiMainScreen(new ProcessTerminal());
  const panel = new RunControlsPanel(
    {
      ...run,
      kind: "finished",
      outcome: { kind: "done", result: "Report" },
      activity: {
        messages: Array.from({ length: 10 }, (_, index) => {
          return { role: "user", content: `Transcript message ${index + 1}`, timestamp: index };
        }),
        cost: 0,
        cacheRead: 0,
      },
    },
    {
      tui,
      cwd: process.cwd(),
      theme: {
        fg(_color: string, text: string) {
          return text;
        },
      },
    },
    getKeybindings(),
    () => {
      return 6;
    },
    () => {
      assert.fail("Scrolling must not invoke a run action");
    },
  );
  return panel;
};

const readPanel = (panel: RunControlsPanel): string => {
  return stripTerminalSequences(panel.render(100).join("\n"));
};

test("wheel input scrolls the displayed transcript rather than the parent", () => {
  const panel = transcriptPanel();
  const before = readPanel(panel);

  const event = panel.handleMouse({
    type: "wheel",
    button: "none",
    x: 10,
    y: 3,
    screenX: 10,
    screenY: 3,
    width: 100,
    height: 9,
    shift: false,
    alt: false,
    ctrl: false,
    wheelDelta: 100,
  });

  assert.doesNotMatch(before, /Transcript message 10/);
  assert.equal(event?.handled, true);
  assert.match(readPanel(panel), /Transcript message 10/);
});

test("End and Home jump between the last and first transcript pages", () => {
  const panel = transcriptPanel();
  readPanel(panel);

  panel.handleInput("\x1b[F");
  const lastPage = readPanel(panel);
  panel.handleInput("\x1b[H");
  const firstPage = readPanel(panel);

  assert.match(lastPage, /Transcript message 10/);
  assert.doesNotMatch(firstPage, /Transcript message 10/);
  assert.match(firstPage, /Transcript message 1\b/);
});

test("getStopRunAction_running_returns an action value for the selected run", () => {
  assert.deepEqual(getStopRunAction({ ...run, kind: "running", progress: "Reading" }), {
    kind: "stop",
    runId: "run-1",
  });
  return;
});

test("getStopRunAction_other states_do not offer Stop", () => {
  assert.equal(getStopRunAction({ ...run, kind: "starting" }), undefined);
  assert.equal(getStopRunAction({ ...run, kind: "stopping", progress: "Reading" }), undefined);
  assert.equal(
    getStopRunAction({ ...run, kind: "finished", outcome: { kind: "canceled" } }),
    undefined,
  );
  return;
});

test("getRunDetailsBody_finished_shows the outcome and any report text", () => {
  assert.equal(
    getRunDetailsBody({ ...run, kind: "finished", outcome: { kind: "done", result: "Report" } }),
    "Finished\n\nReport",
  );
  assert.equal(
    getRunDetailsBody({ ...run, kind: "finished", outcome: { kind: "failed", error: "No model" } }),
    "Failed\n\nNo model",
  );
  assert.equal(
    getRunDetailsBody({ ...run, kind: "finished", outcome: { kind: "canceled" } }),
    "Canceled",
  );
  return;
});

test("getDetailsViewport_offset outside the wrapped body_clamps to a visible page", () => {
  assert.deepEqual(getDetailsViewport(10, 4, 9), { offset: 6, maxOffset: 6 });
  assert.deepEqual(getDetailsViewport(10, 4, -1), { offset: 0, maxOffset: 6 });
  assert.deepEqual(getDetailsViewport(3, 4, 2), { offset: 0, maxOffset: 0 });
  return;
});

test("keepDetailsOffset_new progress_resets scroll but identical progress does not", () => {
  const previous = { ...run, kind: "running", progress: "Reading" } as const;

  assert.equal(keepDetailsOffset(previous, { ...previous }, 4), 4);
  assert.equal(keepDetailsOffset(previous, { ...previous, progress: "Testing" }, 4), 0);
  return;
});
