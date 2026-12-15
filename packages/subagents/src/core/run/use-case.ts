import type { ActiveRun, ClarifyingRun, FinishedRun, WorkingRun } from "./model.ts";
import type {
  CreateSubagentSession,
  LoadAvailableModelReferences,
  SubagentSessionRequest,
} from "./ports.ts";

export const start = async (
  request: SubagentSessionRequest,
  loadAvailableModelReferences: LoadAvailableModelReferences,
  createSubagentSession: CreateSubagentSession,
): Promise<WorkingRun> => {
  const { modelReference } = request;
  const availableModelReferences = await loadAvailableModelReferences();
  const isAvailable = availableModelReferences.some((reference) => {
    return (
      reference.provider === modelReference.provider &&
      reference.modelName === modelReference.modelName
    );
  });
  if (!isAvailable) {
    throw new Error(`Model ${modelReference.toString()} is not available`);
  }
  const sessionId = await createSubagentSession(request);
  return { status: "working", data: { sessionId, modelReference } };
};

export const requestClarification = (run: WorkingRun, question: string): ClarifyingRun => {
  return { status: "clarification", data: run.data, question };
};

export const answerClarification = (run: ClarifyingRun): WorkingRun => {
  return { status: "working", data: run.data };
};

export const complete = (run: WorkingRun, result: string) => {
  return {
    status: "finished",
    data: run.data,
    outcome: { kind: "done", result },
  } as const satisfies FinishedRun;
};

export const fail = (run: ActiveRun, error: string) => {
  return {
    status: "finished",
    data: run.data,
    outcome: { kind: "failed", error },
  } as const satisfies FinishedRun;
};

export const confirmCancellation = (run: ActiveRun) => {
  return {
    status: "finished",
    data: run.data,
    outcome: { kind: "canceled" },
  } as const satisfies FinishedRun;
};
