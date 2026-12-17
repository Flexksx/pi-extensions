import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { ModelRegistry, ModelRuntime } from "@earendil-works/pi-coding-agent";

import { createModelAvailabilityAdapter } from "../src/core/models/adapters/outbound/pi-model-registry.ts";
import { parse } from "../src/core/models/domain/model.ts";

const registryWithModels = async (testContext: TestContext): Promise<ModelRegistry> => {
  const directory = await mkdtemp(path.join(tmpdir(), "subagents-models-"));
  testContext.after(() => {
    return rm(directory, { recursive: true, force: true });
  });
  const runtime = await ModelRuntime.create({
    authPath: path.join(directory, "auth.json"),
    modelsPath: null,
    refreshOnCreate: false,
  });
  const registry = new ModelRegistry(runtime);
  registry.registerVirtualModel({
    provider: "provider",
    id: "model",
    name: "Test model",
    route: () => {
      throw new Error("An availability check must not route a request");
    },
  });
  return registry;
};

test("the Pi model availability adapter accepts an exact available reference", async (t) => {
  const registry = await registryWithModels(t);
  const requireAvailableModel = createModelAvailabilityAdapter(registry);

  await requireAvailableModel(parse("provider/model"));
});

test("the Pi model availability adapter rejects partial matches", async (t) => {
  const registry = await registryWithModels(t);
  const requireAvailableModel = createModelAvailabilityAdapter(registry);

  await assert.rejects(requireAvailableModel(parse("other-provider/model")), {
    name: "Error",
    message: "Model other-provider/model is not available",
  });
  await assert.rejects(requireAvailableModel(parse("provider/other-model")), {
    name: "Error",
    message: "Model provider/other-model is not available",
  });
});
