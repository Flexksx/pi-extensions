import { AssistantMessageComponent } from "@earendil-works/pi-coding-agent";
import { matchesKey, Text, truncateToWidth } from "@earendil-works/pi-tui";

import { createTranscript, sanitizeTranscriptText, updateStreamingMessage } from "./transcript.ts";

import type { RunOutcome } from "../../core/run/application/use-case.ts";
import type { RunActivity, RunSnapshot } from "../../runtime/live-runs.ts";
import type { TranscriptUI } from "./transcript.ts";
import type { KeybindingsManager, Theme } from "@earendil-works/pi-coding-agent";
import type { Component, TuiMouseEvent, TuiMouseEventResult } from "@earendil-works/pi-tui";

type StopRunAction = { readonly kind: "stop"; readonly runId: string };

export type RunDetailsAction = { readonly kind: "back" } | StopRunAction;

type DetailsViewport = { readonly offset: number; readonly maxOffset: number };

const getOutcomeText = (outcome: RunOutcome): string => {
  if (outcome.kind === "canceled") {
    return "Canceled";
  }
  if (outcome.kind === "done") {
    return `Finished\n\n${outcome.result}`;
  }
  return `Failed\n\n${outcome.error}`;
};

export const getRunDetailsBody = (run: RunSnapshot): string => {
  if (run.kind === "starting") {
    return "Opening a child session…";
  }
  if (run.kind === "stopping") {
    return "Stopping…";
  }
  if (run.kind === "running") {
    return run.progress;
  }
  return getOutcomeText(run.outcome);
};

export const getStopRunAction = (run: RunSnapshot): StopRunAction | undefined => {
  if (run.kind === "running") {
    return { kind: "stop", runId: run.id };
  }
  return undefined;
};

const clampOffset = (offset: number, maxOffset: number): number => {
  return Math.max(0, Math.min(maxOffset, offset));
};

export const getDetailsViewport = (
  lineCount: number,
  height: number,
  offset: number,
): DetailsViewport => {
  const maxOffset = Math.max(0, lineCount - height);
  return { offset: clampOffset(offset, maxOffset), maxOffset };
};

export const keepDetailsOffset = (
  previous: RunSnapshot,
  current: RunSnapshot,
  offset: number,
): number => {
  if (previous.id !== current.id || previous.kind !== current.kind) {
    return 0;
  }
  if (getRunDetailsBody(previous) !== getRunDetailsBody(current)) {
    return 0;
  }
  return offset;
};

const getFooter = (run: RunSnapshot, viewport: DetailsViewport, lineCount: number): string => {
  const controls = getStopRunAction(run) ? "Ctrl+X stop · Esc back" : "Esc back";
  if (viewport.maxOffset > 0) {
    const first = viewport.offset + 1;
    const last = lineCount - viewport.maxOffset + viewport.offset;
    return `${first}-${last}/${lineCount} · ↑↓ PgUp/PgDn Home/End · ${controls}`;
  }
  return controls;
};

const usageLabel = (activity: RunActivity): string => {
  return `$${activity.cost.toFixed(4)} · ${activity.cacheRead.toLocaleString()} cached input tokens`;
};

export class RunControlsPanel implements Component {
  private readonly text = new Text("", 0, 0);
  private viewport: DetailsViewport = { offset: 0, maxOffset: 0 };
  private readonly theme: Pick<Theme, "fg">;
  private followTail: boolean;
  private transcript?: { messages: RunActivity["messages"]; component: Component };
  private streaming?: AssistantMessageComponent;
  private renderedStreaming?: RunActivity["streaming"];

  constructor(
    private run: RunSnapshot,
    private readonly display: TranscriptUI & { readonly theme: Pick<Theme, "fg"> },
    private readonly keys: Pick<KeybindingsManager, "matches">,
    private readonly viewportHeight: () => number,
    private readonly onAction: (action: RunDetailsAction) => void,
  ) {
    this.theme = display.theme;
    this.followTail = run.kind !== "finished";
    this.setText(run);
  }

  get runId(): string {
    return this.run.id;
  }

  update(run: RunSnapshot): void {
    if (!run.activity) {
      const offset = keepDetailsOffset(this.run, run, this.viewport.offset);
      this.viewport = { ...this.viewport, offset };
    }
    this.run = run;
    this.setText(run);
  }

  handleInput(data: string): void {
    if (this.keys.matches(data, "tui.select.cancel")) {
      this.onAction({ kind: "back" });
      return;
    }
    if (matchesKey(data, "ctrl+x")) {
      const action = getStopRunAction(this.run);
      if (action) {
        this.onAction(action);
      }
      return;
    }
    if (matchesKey(data, "home") || this.keys.matches(data, "tui.altScreen.top")) {
      this.scrollTo(0);
      return;
    }
    if (matchesKey(data, "end") || this.keys.matches(data, "tui.altScreen.bottom")) {
      this.scrollTo(this.viewport.maxOffset);
      return;
    }
    if (this.keys.matches(data, "tui.select.up")) {
      this.scroll(-1);
    } else if (this.keys.matches(data, "tui.select.down")) {
      this.scroll(1);
    } else if (this.keys.matches(data, "tui.select.pageUp")) {
      this.scroll(-this.viewportHeight());
    } else if (this.keys.matches(data, "tui.select.pageDown")) {
      this.scroll(this.viewportHeight());
    }
  }

  handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
    if (event.type !== "wheel" || event.wheelDelta === undefined) {
      return undefined;
    }
    const previous = this.viewport.offset;
    this.scroll(event.wheelDelta);
    return { handled: true, render: previous !== this.viewport.offset };
  }

  render(width: number): string[] {
    const body = this.renderBody(width);
    const height = this.viewportHeight();
    const offset = this.run.activity && this.followTail ? body.length : this.viewport.offset;
    const viewport = getDetailsViewport(body.length, height, offset);
    this.viewport = viewport;
    return [
      truncateToWidth(
        this.theme.fg("accent", `${sanitizeTranscriptText(this.run.title)} (${this.runId})`),
        width,
      ),
      ...this.renderStatus(width),
      ...body.slice(viewport.offset, viewport.offset + height),
      truncateToWidth(this.theme.fg("dim", getFooter(this.run, viewport, body.length)), width),
    ];
  }

  invalidate(): void {
    this.text.invalidate();
    this.transcript?.component.invalidate();
    this.streaming?.invalidate();
  }

  private scroll(lines: number): void {
    this.scrollTo(this.viewport.offset + lines);
  }

  private scrollTo(offset: number): void {
    const { maxOffset } = this.viewport;
    const next = clampOffset(offset, maxOffset);
    this.viewport = { offset: next, maxOffset };
    this.followTail = next === maxOffset;
  }

  private setText(run: RunSnapshot): void {
    this.text.setText(sanitizeTranscriptText(`${run.task}\n\n${getRunDetailsBody(run)}`));
  }

  private renderBody(width: number): readonly string[] {
    const { activity } = this.run;
    const hasTranscript = activity && activity.messages.length > 0;
    if (!hasTranscript || width < 4) {
      return this.text.render(width);
    }
    const { messages, streaming } = activity;
    if (this.transcript?.messages !== messages) {
      this.transcript = { messages, component: createTranscript(messages, this.display) };
    }
    const lines = this.transcript.component.render(width);
    if (streaming) {
      this.streaming ??= new AssistantMessageComponent();
      if (this.renderedStreaming !== streaming) {
        updateStreamingMessage(this.streaming, streaming);
        this.renderedStreaming = streaming;
      }
      return [...lines, ...this.streaming.render(width)];
    }
    if (this.run.kind === "finished" && this.run.outcome.kind === "failed") {
      const error = new Text(sanitizeTranscriptText(this.run.outcome.error), 1, 1);
      return [...lines, ...error.render(width)];
    }
    return lines;
  }

  private renderStatus(width: number): string[] {
    const { activity } = this.run;
    if (!activity) {
      return [];
    }
    let status: string;
    if (this.run.kind === "finished" && this.run.outcome.kind === "done") {
      status = "Finished";
    } else {
      status = sanitizeTranscriptText(getRunDetailsBody(this.run)).split("\n")[0] ?? "";
    }
    return [truncateToWidth(this.theme.fg("dim", `${status} · ${usageLabel(activity)}`), width)];
  }
}
