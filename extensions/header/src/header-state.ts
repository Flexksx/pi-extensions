import type { SessionStatus } from "./status.ts";

export type Activity = "idle" | "working";

export interface LiveHeader {
  readonly status: SessionStatus;
  readonly activity: Activity;
}

export type HeaderEvent =
  | { readonly kind: "status-changed"; readonly status: SessionStatus }
  | { readonly kind: "work-started" }
  | { readonly kind: "work-settled" };

export const headerOf = (status: SessionStatus): LiveHeader => {
  return { status, activity: "idle" };
};

export const reduceHeader = (header: LiveHeader, event: HeaderEvent): LiveHeader => {
  switch (event.kind) {
    case "status-changed":
      return { ...header, status: event.status };
    case "work-started":
      return { ...header, activity: "working" };
    case "work-settled":
      return { ...header, activity: "idle" };
  }
};
