import { execFileSync } from "node:child_process";
import { homedir, userInfo } from "node:os";

import { UNKNOWN_VALUE_GLYPH } from "./format.ts";
import {
  greetingOf,
  knownUsage,
  type ModelStatus,
  type SessionStatus,
  spendOf,
  unknownUsage,
  type Usage,
} from "./status.ts";

import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

export interface Operator {
  readonly name: string;
  readonly home: string;
}

const NO_MODEL = "no model";
const DEFAULT_EFFORT = "off";
const NAME_SEPARATOR = /\s+/;
const HOME_SEPARATOR = "/";
const HOME_GLYPH = "~";

const gitName = (): string => {
  try {
    return execFileSync("git", ["config", "user.name"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
};

const capitalise = (word: string): string => {
  return word.charAt(0).toUpperCase() + word.slice(1);
};

const operatorName = (): string => {
  const configured = process.env.PI_HEADER_NAME?.trim();
  if (configured) {
    return configured;
  }
  const fromGit = gitName().split(NAME_SEPARATOR)[0];
  if (fromGit) {
    return capitalise(fromGit);
  }
  return capitalise(userInfo().username);
};

export const readOperator = (): Operator => {
  return {
    name: operatorName(),
    home: homedir(),
  };
};

type EntryType = ReturnType<ExtensionContext["sessionManager"]["getEntries"]>[number]["type"];
type UsageCost = { readonly cost?: { readonly total?: number | null } | null } | null;
type UsageEntryType = "usage" | "branch_summary" | "compaction";

type CostEntry =
  | { readonly type: Exclude<EntryType, "message" | UsageEntryType> }
  | { readonly type: UsageEntryType; readonly usage?: UsageCost }
  | {
      readonly type: "message";
      readonly message: {
        readonly role: string;
        readonly usage?: UsageCost;
      };
    };

interface SessionContext {
  readonly cwd: string;
  readonly model?: {
    readonly name?: string;
    readonly id?: string;
    readonly provider?: string;
    readonly reasoning?: boolean;
  };
  readonly thinkingLevel?: string;
  getContextUsage(): { readonly tokens: number | null; readonly contextWindow: number } | undefined;
  readonly sessionManager: {
    getEntries(): readonly CostEntry[];
  };
}

export const sessionCost = (entries: readonly CostEntry[]): number => {
  let total = 0;
  for (const entry of entries) {
    if (entry.type === "message") {
      if (entry.message.role === "assistant" || entry.message.role === "toolResult") {
        total += entry.message.usage?.cost?.total ?? 0;
      }
    } else if ("usage" in entry) {
      total += entry.usage?.cost?.total ?? 0;
    }
  }
  return total;
};

export const shortenDirectory = (path: string, home: string): string => {
  return path.startsWith(`${home}${HOME_SEPARATOR}`)
    ? `${HOME_GLYPH}${HOME_SEPARATOR}${path.slice(home.length + 1)}`
    : path;
};

const usageOf = (context: SessionContext): Usage => {
  const reported = context.getContextUsage();
  if (!reported || reported.tokens === null) {
    return unknownUsage;
  }
  if (reported.contextWindow <= 0) {
    return unknownUsage;
  }
  return knownUsage(reported.tokens, reported.contextWindow);
};

const modelNameOf = (model: SessionContext["model"]): string => {
  const name = model?.name;
  if (name) {
    return name;
  }
  const id = model?.id;
  if (id) {
    return id;
  }
  return NO_MODEL;
};

const modelStatusOf = (context: SessionContext): ModelStatus => {
  const model = context.model;
  return {
    name: modelNameOf(model),
    provider: model?.provider ?? UNKNOWN_VALUE_GLYPH,
    effort: model?.reasoning
      ? { kind: "available", level: context.thinkingLevel ?? DEFAULT_EFFORT }
      : { kind: "unavailable" },
  };
};

export const readSessionStatus = (
  context: SessionContext,
  operator: Operator,
  now: Date,
): SessionStatus => {
  return {
    greeting: greetingOf(now.getHours(), operator.name),
    model: modelStatusOf(context),
    usage: usageOf(context),
    spend: spendOf(sessionCost(context.sessionManager.getEntries())),
    directory: shortenDirectory(context.cwd, operator.home),
  };
};
