import assert from "node:assert/strict";
import { test } from "node:test";

import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

import { readSessionStatus, sessionCost, shortenDirectory } from "../src/session.ts";

interface ContextParts {
  readonly tokens?: number | null;
  readonly contextWindow?: number;
  readonly model?: {
    readonly name?: string;
    readonly id?: string;
    readonly provider?: string;
    readonly reasoning?: boolean;
  };
  readonly thinkingLevel?: string;
  readonly branch?: readonly unknown[];
  readonly cwd?: string;
}

const contextOf = (parts: ContextParts = {}): ExtensionContext => {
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
        percent: null,
      };
    },
    sessionManager: {
      getBranch: () => {
        return parts.branch ?? [];
      },
    },
  } as unknown as ExtensionContext;
};

const operator = { name: "Flexksx", home: "/home/flexksx" };
const now = new Date(2024, 0, 1, 14, 0, 0);

const assistantEntry = (total: number) => {
  return {
    type: "message",
    message: { role: "assistant", usage: { cost: { total } } },
  };
};

const costOf = (branch: readonly unknown[]): number => {
  return sessionCost(branch as Parameters<typeof sessionCost>[0]);
};

test("the session cost sums assistant messages", () => {
  const branch = [
    assistantEntry(1.25),
    { type: "message", message: { role: "user" } },
    { type: "model_change", provider: "anthropic" },
    assistantEntry(0.5),
  ];
  assert.equal(costOf(branch), 1.75);
});

test("the session cost ignores assistant messages without cost", () => {
  assert.equal(costOf([{ type: "message", message: { role: "assistant" } }]), 0);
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
