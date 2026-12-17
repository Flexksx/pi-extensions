import assert from "node:assert/strict";
import { test } from "node:test";

import { parse } from "../src/core/models/domain/model.ts";
import {
  answerClarification,
  confirmCancellation,
  requestClarification,
} from "../src/core/run/application/use-case.ts";
import { parseSessionId } from "../src/core/session/domain/session-id.ts";

import type { ClarifyingRun, FinishedRun, WorkingRun } from "../src/core/run/domain/model.ts";

const working: WorkingRun = {
  status: "working",
  data: {
    session: {
      sessionId: parseSessionId("child-session"),
      modelReference: parse("provider/model"),
    },
    prompt: "Find out why the check fails.",
  },
};

test("asking the parent pauses the run and preserves its prompt", () => {
  const clarifying = requestClarification(working, "Which workspace should I inspect?");

  assert.deepEqual(clarifying, {
    status: "clarification",
    data: working.data,
    question: "Which workspace should I inspect?",
  });
});

const clarifying: ClarifyingRun = {
  status: "clarification",
  data: working.data,
  question: "Which workspace should I inspect?",
};

test("answering a clarification resumes the run with its original prompt", () => {
  const resumed = answerClarification(clarifying);

  assert.deepEqual(resumed, working);
});

test("canceling a clarification keeps the run data but drops the pending question", () => {
  const finished = confirmCancellation(clarifying);

  assert.deepEqual(finished, {
    status: "finished",
    data: clarifying.data,
    outcome: { kind: "canceled" },
  });
});

type AssertTrue<Condition extends true> = Condition;

export type WorkingHasNoQuestion = AssertTrue<"question" extends keyof WorkingRun ? false : true>;
export type FinishedHasNoQuestion = AssertTrue<"question" extends keyof FinishedRun ? false : true>;
export type CannotAskWhileClarifying = AssertTrue<
  ClarifyingRun extends Parameters<typeof requestClarification>[0] ? false : true
>;
export type CannotAnswerWhileWorking = AssertTrue<
  WorkingRun extends Parameters<typeof answerClarification>[0] ? false : true
>;
