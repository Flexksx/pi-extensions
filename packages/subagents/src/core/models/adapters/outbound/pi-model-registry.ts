import { format, type ModelReference } from "../../domain/model.ts";

import type { RequireAvailableModel } from "../../application/ports.ts";
import type { ModelRegistry } from "@earendil-works/pi-coding-agent";

export const requireAvailableModel = async (
  reference: ModelReference,
  registry: ModelRegistry,
): Promise<void> => {
  const isAvailable = registry.getAvailable().some((model) => {
    return model.provider === reference.provider && model.id === reference.id;
  });
  if (!isAvailable) {
    throw new Error(`Model ${format(reference)} is not available`);
  }
  return;
};

export const createModelAvailabilityAdapter = (registry: ModelRegistry): RequireAvailableModel => {
  return (reference) => {
    return requireAvailableModel(reference, registry);
  };
};
