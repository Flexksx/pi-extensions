import type { ModelReference } from "../../models/domain/model.ts";
import type { ChildSession } from "../domain/model.ts";
import type { SessionId } from "../domain/session-id.ts";

export { parseSessionId, type SessionId } from "../domain/session-id.ts";

export type SubagentSessionRequest = {
  readonly parentSessionId: SessionId;
  readonly modelReference: ModelReference;
};

export type CreateSubagentSession = (request: SubagentSessionRequest) => Promise<ChildSession>;

export type DelegateTask = (sessionId: SessionId, task: string) => Promise<void>;

export type DisposeSubagentSession = (sessionId: SessionId) => void;
