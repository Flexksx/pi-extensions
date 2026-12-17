import type { Brand } from "../../shared/domain/brand.ts";

export type SessionId = Brand<string, "SessionId">;

const isSessionId = (value: string): value is SessionId => {
  return value.trim().length > 0;
};

export const parseSessionId = (value: string): SessionId => {
  if (!isSessionId(value)) {
    throw new RangeError("Session ID must be nonblank");
  }
  return value;
};
