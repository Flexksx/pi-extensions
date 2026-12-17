import assert from "node:assert/strict";
import { test } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { getChildUsage } from "../src/runtime/child-usage.ts";

const usage = {
  input: 5,
  output: 10,
  cacheRead: 1024,
  cacheWrite: 0,
  totalTokens: 1039,
  cost: { input: 0, output: 0.02, cacheRead: 0, cacheWrite: 0, total: 0.02 },
};
const model = { provider: "openai", model: "child-model" };

test("the child ledger counts every model call, including the failed final call", () => {
  const child = SessionManager.inMemory();
  const first = child.appendMessage({
    role: "assistant",
    api: "openai-responses",
    ...model,
    content: [],
    usage,
    stopReason: "toolUse",
    timestamp: 1,
  });
  child.appendCompaction("Earlier work", first, 1200, undefined, false, usage);
  child.appendMessage({
    role: "assistant",
    api: "openai-responses",
    ...model,
    content: [],
    usage,
    stopReason: "error",
    timestamp: 2,
  });

  assert.deepEqual(getChildUsage(child.getEntries(), model), [
    { ...model, kind: "subagent", usage },
    { ...model, kind: "subagent", usage },
    { ...model, kind: "subagent", usage },
  ]);
});

test("the child ledger does not re-record usage from tools executed by the parent", () => {
  const child = SessionManager.inMemory();
  child.appendMessage({
    role: "toolResult",
    toolName: "query",
    toolCallId: "call-1",
    content: [],
    usage,
    isError: false,
    timestamp: 1,
  });

  assert.deepEqual(getChildUsage(child.getEntries(), model), []);
});
