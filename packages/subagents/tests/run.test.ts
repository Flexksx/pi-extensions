import assert from "node:assert/strict";
import { test } from "node:test";

import { parse } from "../src/core/models/domain/model.ts";
import {
  parseSessionId,
  start,
  type StartSubagentRequest,
} from "../src/core/run/application/use-case.ts";

import type { WorkingRun } from "../src/core/run/domain/model.ts";
import type {
  CreateSubagentSession,
  DelegateTask,
  DisposeSubagentSession,
  SessionId,
} from "../src/core/session/application/ports.ts";

const request: StartSubagentRequest = {
  parentSessionId: parseSessionId("parent-session"),
  modelReference: parse("provider/model"),
  prompt: "Find out why the check fails only in the workspace root.",
};

const session = {
  sessionId: parseSessionId("child-session"),
  modelReference: request.modelReference,
};
const available = () => {
  return Promise.resolve();
};

type AssertTrue<Condition extends true> = Condition;

type SessionBoundaryIds = [
  StartSubagentRequest["parentSessionId"],
  Parameters<CreateSubagentSession>[0]["parentSessionId"],
  Awaited<ReturnType<CreateSubagentSession>>["sessionId"],
  Parameters<DelegateTask>[0],
  Parameters<DisposeSubagentSession>[0],
];

export type SessionBoundariesRejectRawStrings = AssertTrue<
  SessionBoundaryIds extends SessionId[] ? true : false
>;

test("start returns only the working run after prompt admission", async () => {
  const admission = Promise.withResolvers<void>();
  const submitted = Promise.withResolvers<void>();
  const createSubagentSession: CreateSubagentSession = (sessionRequest) => {
    assert.deepEqual(sessionRequest, {
      parentSessionId: request.parentSessionId,
      modelReference: request.modelReference,
    });
    return Promise.resolve(session);
  };
  const delegateTask: DelegateTask = (sessionId, task) => {
    assert.equal(sessionId, session.sessionId);
    assert.equal(task, request.prompt);
    submitted.resolve();
    return admission.promise;
  };
  let returned = false;
  const starting = start(request, {
    requireAvailableModel: available,
    createSubagentSession,
    delegateTask,
    disposeSubagentSession: (sessionId) => {
      assert.fail(`start disposed session ${sessionId} after admitting the task`);
    },
  }).then((result) => {
    returned = true;
    return result;
  });

  await Promise.race([submitted.promise, starting]);
  assert.equal(returned, false);
  admission.resolve();
  const run: WorkingRun = await starting;
  assert.deepEqual(run, {
    status: "working",
    data: { session, prompt: request.prompt },
  });
});

test("start rejects an unavailable model before creating a child", async () => {
  const unavailable = new Error("Model provider/model is not available");
  const requireAvailableModel = () => {
    return Promise.reject(unavailable);
  };
  const rejectSessionPortCall = () => {
    assert.fail(`start called the session port after ${unavailable.message}`);
  };

  await assert.rejects(
    start(request, {
      requireAvailableModel,
      createSubagentSession: rejectSessionPortCall,
      delegateTask: rejectSessionPortCall,
      disposeSubagentSession: rejectSessionPortCall,
    }),
    unavailable,
  );
});

test("start disposes the child if task delegation fails", async () => {
  const failure = new Error("Prompt preflight failed");
  let disposedSessionId: SessionId | undefined;
  const createSubagentSession: CreateSubagentSession = () => {
    return Promise.resolve(session);
  };
  const delegateTask: DelegateTask = () => {
    return Promise.reject(failure);
  };
  const disposeSubagentSession: DisposeSubagentSession = (sessionId) => {
    disposedSessionId = sessionId;
  };

  await assert.rejects(
    start(request, {
      requireAvailableModel: available,
      createSubagentSession,
      delegateTask,
      disposeSubagentSession,
    }),
    failure,
  );
  assert.equal(disposedSessionId, session.sessionId);
});
