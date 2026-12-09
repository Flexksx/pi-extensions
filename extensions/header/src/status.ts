export type Usage =
  | { readonly kind: "unknown" }
  | { readonly kind: "known"; readonly tokens: number; readonly window: number };

export const unknownUsage: Usage = { kind: "unknown" };

export class InvalidUsage extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidUsage";
  }
}

export class InvalidSpend extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSpend";
  }
}

export class InvalidHour extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidHour";
  }
}

const PERCENT_SCALE = 100;
const NOON_HOUR = 12;
const EVENING_HOUR = 18;
const FIRST_HOUR = 0;
const LAST_HOUR = 23;

export const knownUsage = (tokens: number, window: number): Usage => {
  if (!Number.isFinite(tokens) || tokens < 0) {
    throw new InvalidUsage(`tokens must be a non-negative number, got ${tokens}`);
  }
  if (!Number.isFinite(window) || window <= 0) {
    throw new InvalidUsage(`window must be positive, got ${window}`);
  }
  return { kind: "known", tokens, window };
};

export const percentOf = (usage: Usage): number | null => {
  return usage.kind === "unknown" ? null : (usage.tokens / usage.window) * PERCENT_SCALE;
};

export type Spend = { readonly usd: number };

export const spendOf = (usd: number): Spend => {
  if (!Number.isFinite(usd) || usd < 0) {
    throw new InvalidSpend(`spend must be a non-negative number, got ${usd}`);
  }
  return { usd };
};

export type Effort =
  | { readonly kind: "available"; readonly level: string }
  | { readonly kind: "unavailable" };

export type GreetingPeriod = "morning" | "afternoon" | "evening";

export type Greeting = {
  readonly period: GreetingPeriod;
  readonly name: string;
};

const periodOf = (hour: number): GreetingPeriod => {
  if (hour < NOON_HOUR) {
    return "morning";
  }
  if (hour < EVENING_HOUR) {
    return "afternoon";
  }
  return "evening";
};

const isHourOfDay = (hour: number): boolean => {
  return Number.isInteger(hour) && hour >= FIRST_HOUR && hour <= LAST_HOUR;
};

export const greetingOf = (hour: number, name: string): Greeting => {
  if (!isHourOfDay(hour)) {
    throw new InvalidHour(`hour must be an integer from 0 to 23, got ${hour}`);
  }
  return { period: periodOf(hour), name };
};

export type ModelStatus = {
  readonly name: string;
  readonly provider: string;
  readonly effort: Effort;
};

export interface SessionStatus {
  readonly greeting: Greeting;
  readonly model: ModelStatus;
  readonly usage: Usage;
  readonly spend: Spend;
  readonly directory: string;
}
