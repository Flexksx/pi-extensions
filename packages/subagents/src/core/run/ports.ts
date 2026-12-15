import type { ModelReference } from "../models/model.ts";

export type SubagentSessionRequest = {
  readonly parentSessionId: string;
  readonly modelReference: ModelReference;
  readonly question: string;
  readonly context: string;
};

export type LoadAvailableModelReferences = () => Promise<readonly ModelReference[]>;

export type CreateSubagentSession = (request: SubagentSessionRequest) => Promise<string>;
