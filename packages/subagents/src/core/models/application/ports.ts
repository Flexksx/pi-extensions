import type { ModelReference } from "../domain/model.ts";

export type RequireAvailableModel = (modelReference: ModelReference) => Promise<void>;
