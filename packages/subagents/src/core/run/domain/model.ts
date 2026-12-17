import type { ChildSession } from "../../session/domain/model.ts";

export type RunOutcome =
  | { readonly kind: "done"; readonly result: string }
  | { readonly kind: "canceled" }
  | { readonly kind: "failed"; readonly error: string };

export type RunOutcomeKind = RunOutcome["kind"];

type SubagentRunData = {
  readonly session: ChildSession;
  readonly prompt: string;
};

export type WorkingRun = {
  readonly status: "working";
  readonly data: SubagentRunData;
};

export type ClarifyingRun = {
  readonly status: "clarification";
  readonly data: SubagentRunData;
  readonly question: string;
};

export type FinishedRun = {
  readonly status: "finished";
  readonly data: SubagentRunData;
  readonly outcome: RunOutcome;
};

export type ActiveRun = WorkingRun | ClarifyingRun;

export type RunState = ActiveRun | FinishedRun;

export type RunStateStatus = RunState["status"];

export const requestClarification = (run: WorkingRun, question: string): ClarifyingRun => {
  return { status: "clarification", data: run.data, question };
};

export const answerClarification = (run: ClarifyingRun): WorkingRun => {
  return { status: "working", data: run.data };
};
