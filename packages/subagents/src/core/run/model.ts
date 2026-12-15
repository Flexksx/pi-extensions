import type { ModelReference } from "../models/model.ts";

type RunOutcome =
  | { readonly kind: "done"; readonly result: string }
  | { readonly kind: "canceled" }
  | { readonly kind: "failed"; readonly error: string };

export type RunOutcomeKind = RunOutcome["kind"];

export type RunSessionData = {
  readonly sessionId: string;
  readonly modelReference: ModelReference;
};

export type WorkingRun = {
  readonly status: "working";
  readonly data: RunSessionData;
};

export type ClarifyingRun = {
  readonly status: "clarification";
  readonly data: RunSessionData;
  readonly question: string;
};

export type FinishedRun = {
  readonly status: "finished";
  readonly data: RunSessionData;
  readonly outcome: RunOutcome;
};

export type ActiveRun = WorkingRun | ClarifyingRun;

export type RunState = ActiveRun | FinishedRun;

export type RunStateStatus = RunState["status"];
