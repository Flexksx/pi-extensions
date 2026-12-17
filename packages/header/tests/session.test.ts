import assert from "node:assert/strict";
import { test } from "node:test";

import { readSessionStatus, sessionCost, shortenDirectory } from "../src/session.ts";

type SessionContext = Parameters<typeof readSessionStatus>[0];
type BranchEntries = Parameters<typeof sessionCost>[0];

interface ContextParts extends Pick<SessionContext, "model" | "thinkingLevel"> {
  readonly tokens?: number | null;
  readonly contextWindow?: number;
  readonly branch?: BranchEntries;
  readonly cwd?: string;
}

const contextOf = (parts: ContextParts = {}): SessionContext => {
  return {
    cwd: parts.cwd ?? "/work",
    model: parts.model,
    thinkingLevel: parts.thinkingLevel,
    getContextUsage: () => {
      if (parts.tokens === undefined && parts.contextWindow === undefined) {
        return undefined;
      }
      return {
        tokens: parts.tokens ?? null,
        contextWindow: parts.contextWindow ?? 0,
      };
    },
    sessionManager: {
      getEntries: () => {
        return parts.branch ?? [];
      },
    },
  };
};

const operator = { name: "Flexksx", home: "/home/flexksx" };
const now = new Date(2024, 0, 1, 14, 0, 0);

const assistantEntry = (total: number): BranchEntries[number] => {
  return {
    type: "message",
    message: { role: "assistant", usage: { cost: { total } } },
  };
};

test("the session cost sums assistant messages", () => {
  const branch: BranchEntries = [
    assistantEntry(1.25),
    { type: "message", message: { role: "user" } },
    { type: "model_change" },
    assistantEntry(0.5),
  ];
  assert.equal(sessionCost(branch), 1.75);
});

test("the session cost includes usage recorded for subagents", () => {
  const entries: BranchEntries = [
    assistantEntry(1.25),
    { type: "usage", usage: { cost: { total: 0.5 } } },
  ];

  assert.equal(sessionCost(entries), 1.75);
});

test("the session cost ignores assistant messages without usage or cost", () => {
  const branch: BranchEntries = [
    { type: "message", message: { role: "assistant" } },
    { type: "message", message: { role: "assistant", usage: {} } },
    { type: "message", message: { role: "assistant", usage: { cost: {} } } },
  ];
  assert.equal(sessionCost(branch), 0);
});

test("a directory under home is shortened", () => {
  assert.equal(
    shortenDirectory("/home/flexksx/Projects/pi-extensions", "/home/flexksx"),
    "~/Projects/pi-extensions",
  );
});

test("a directory outside home stays absolute", () => {
  assert.equal(shortenDirectory("/srv/repo", "/home/flexksx"), "/srv/repo");
});

test("a directory equal to home stays absolute", () => {
  assert.equal(shortenDirectory("/home/flexksx", "/home/flexksx"), "/home/flexksx");
});

test("a status reads the model, usage, spend, greeting and directory", () => {
  const context = contextOf({
    tokens: 42750,
    contextWindow: 200_000,
    model: { name: "Claude Sonnet 4.5", provider: "anthropic", reasoning: true },
    thinkingLevel: "high",
    branch: [assistantEntry(1.5)],
    cwd: "/home/flexksx/Projects/pi-extensions",
  });
  const status = readSessionStatus(context, operator, now);
  assert.equal(status.greeting.period, "afternoon");
  assert.equal(status.greeting.name, "Flexksx");
  assert.deepEqual(status.model, {
    name: "Claude Sonnet 4.5",
    provider: "anthropic",
    effort: { kind: "available", level: "high" },
  });
  assert.deepEqual(status.usage, { kind: "known", tokens: 42750, window: 200_000 });
  assert.equal(status.spend.usd, 1.5);
  assert.equal(status.directory, "~/Projects/pi-extensions");
});

test("a missing model falls back to placeholders", () => {
  const status = readSessionStatus(contextOf(), operator, now);
  assert.deepEqual(status.model, {
    name: "no model",
    provider: "—",
    effort: { kind: "unavailable" },
  });
});

test("an empty model name falls back to its id, then to the placeholder", () => {
  const withId = readSessionStatus(
    contextOf({ model: { name: "", id: "model-id" } }),
    operator,
    now,
  );
  assert.equal(withId.model.name, "model-id");
  const withoutId = readSessionStatus(contextOf({ model: { name: "", id: "" } }), operator, now);
  assert.equal(withoutId.model.name, "no model");
});

test("a reasoning model without a thinking level reports off", () => {
  const status = readSessionStatus(contextOf({ model: { reasoning: true } }), operator, now);
  assert.deepEqual(status.model.effort, { kind: "available", level: "off" });
});

test("unknown token usage stays unknown", () => {
  const status = readSessionStatus(
    contextOf({ tokens: null, contextWindow: 200_000 }),
    operator,
    now,
  );
  assert.deepEqual(status.usage, { kind: "unknown" });
});

test("a zero context window stays unknown", () => {
  const status = readSessionStatus(contextOf({ tokens: 10, contextWindow: 0 }), operator, now);
  assert.deepEqual(status.usage, { kind: "unknown" });
});

test("a zero spend is valid", () => {
  assert.equal(readSessionStatus(contextOf(), operator, now).spend.usd, 0);
});
