import type { ModelReference } from "../../models/domain/model.ts";
import type { SessionId } from "./session-id.ts";

export type ChildSession = {
  readonly sessionId: SessionId;
  readonly modelReference: ModelReference;
};
