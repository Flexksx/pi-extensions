import type { RequireAvailableModel } from "../../models/application/ports.ts";
import type { ModelReference } from "../../models/domain/model.ts";
import type {
  CreateSubagentSession,
  DelegateTask,
  DisposeSubagentSession,
} from "../../session/application/ports.ts";
import type { SessionId } from "../../session/domain/session-id.ts";
import type { ActiveRun, FinishedRun, WorkingRun } from "../domain/model.ts";

export { parseSessionId } from "../../session/domain/session-id.ts";
export { answerClarification, requestClarification } from "../domain/model.ts";
export type { RunOutcome } from "../domain/model.ts";

export type StartSubagentRequest = {
  readonly parentSessionId: SessionId;
  readonly modelReference: ModelReference;
  readonly prompt: string;
};

type StartSubagentPorts = {
  readonly requireAvailableModel: RequireAvailableModel;
  readonly createSubagentSession: CreateSubagentSession;
  readonly delegateTask: DelegateTask;
  readonly disposeSubagentSession: DisposeSubagentSession;
};

export const start = async (
  { parentSessionId, modelReference, prompt }: StartSubagentRequest,
  {
    requireAvailableModel,
    createSubagentSession,
    delegateTask,
    disposeSubagentSession,
  }: StartSubagentPorts,
): Promise<WorkingRun> => {
  await requireAvailableModel(modelReference);
  const session = await createSubagentSession({ parentSessionId, modelReference });
  try {
    await delegateTask(session.sessionId, prompt);
  } catch (error) {
    disposeSubagentSession(session.sessionId);
    throw error;
  }
  return { status: "working", data: { session, prompt } };
};

export const complete = (run: WorkingRun, result: string): FinishedRun => {
  return {
    status: "finished",
    data: run.data,
    outcome: { kind: "done", result },
  };
};

export const fail = (run: ActiveRun, error: string): FinishedRun => {
  return {
    status: "finished",
    data: run.data,
    outcome: { kind: "failed", error },
  };
};

export const confirmCancellation = (run: ActiveRun): FinishedRun => {
  return {
    status: "finished",
    data: run.data,
    outcome: { kind: "canceled" },
  };
};
