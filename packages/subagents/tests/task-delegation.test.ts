import assert from "node:assert/strict";
import { test } from "node:test";

import { createTaskDelegationAdapter } from "../src/core/session/adapters/outbound/pi-session.ts";

import type { PromptOptions } from "@earendil-works/pi-coding-agent";

const task = "Check the work.";

const bindPrompt = (prompt: (text: string, options?: PromptOptions) => Promise<void>) => {
  return createTaskDelegationAdapter({ isIdle: true, prompt });
};

test("task delegation rejects a prompt that never starts", async () => {
  const unavailable = new Error("No credentials");
  const delegateTask = bindPrompt(() => {
    return Promise.reject(unavailable);
  });

  await assert.rejects(delegateTask(task), unavailable);
});

test("task delegation rejects queued input instead of acknowledging it as started", async () => {
  const delegateTask = bindPrompt((_prompt, options) => {
    options?.preflightResult?.("queued");
    return Promise.resolve();
  });

  await assert.rejects(delegateTask(task), {
    message: "Pi completed prompt submission without starting it",
  });
});

test("task delegation resolves on admission without returning a completion handle", async () => {
  const finish = Promise.withResolvers<void>();
  const delegateTask = bindPrompt((prompt, options) => {
    assert.equal(prompt, task);
    assert.ok(options);
    assert.equal(options.expandPromptTemplates, false);
    options.preflightResult?.("started");
    return finish.promise;
  });

  const admission = await delegateTask(task);
  finish.reject(new Error("Connection lost"));

  assert.equal(admission, undefined);
});

test("task delegation rejects a second task while the first is in preflight", async () => {
  const preflight = Promise.withResolvers<void>();
  const delegateTask = bindPrompt(() => {
    return preflight.promise;
  });
  const first = delegateTask(task);

  await assert.rejects(delegateTask(task), {
    message: "Cannot delegate a task while the subagent session is busy",
  });
  const unavailable = new Error("No credentials");
  preflight.reject(unavailable);
  await assert.rejects(first, unavailable);
});
