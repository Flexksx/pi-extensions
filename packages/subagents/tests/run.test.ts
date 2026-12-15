import assert from "node:assert/strict";
import { test } from "node:test";

import { ModelReference } from "../src/core/models/model.ts";
import type { SubagentSessionRequest } from "../src/core/run/ports.ts";
import { start } from "../src/core/run/use-case.ts";

const request: SubagentSessionRequest = {
  parentSessionId: "parent-session",
  modelReference: ModelReference.parse("provider/model"),
  question: "Why does the check fail?",
  context: "It fails only in the workspace root.",
};

test("start sends the question and context to a child using an available model", async () => {
  const loadAvailableModelReferences = () => {
    return Promise.resolve([ModelReference.parse("provider/model")]);
  };
  const createSubagentSession = (sessionRequest: SubagentSessionRequest) => {
    assert.deepEqual(sessionRequest, request);
    return Promise.resolve("child-session");
  };

  const run = await start(request, loadAvailableModelReferences, createSubagentSession);

  assert.deepEqual(run, {
    status: "working",
    data: { sessionId: "child-session", modelReference: request.modelReference },
  });
});

test("start rejects an unavailable model before creating a child", async () => {
  const loadAvailableModelReferences = () => {
    return Promise.resolve([ModelReference.parse("provider/other-model")]);
  };
  const createSubagentSession = () => {
    assert.fail("start called the session port with an unavailable model");
  };

  await assert.rejects(start(request, loadAvailableModelReferences, createSubagentSession), {
    message: "Model provider/model is not available",
  });
});
