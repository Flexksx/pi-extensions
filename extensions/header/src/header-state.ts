import type { SessionStatus } from "./status.ts";

export type Activity =
  | { readonly kind: "idle" }
  | { readonly kind: "working"; readonly tick: number };

export type HeaderState =
  | { readonly kind: "closed" }
  | { readonly kind: "dormant" }
  | {
      readonly kind: "live";
      readonly status: SessionStatus;
      readonly activity: Activity;
    };

export type LiveHeader = Extract<HeaderState, { kind: "live" }>;

export type HeaderEvent =
  | { readonly kind: "session-started"; readonly status: SessionStatus }
  | { readonly kind: "status-changed"; readonly status: SessionStatus }
  | { readonly kind: "work-started" }
  | { readonly kind: "work-ticked" }
  | { readonly kind: "work-settled" }
  | { readonly kind: "session-ended" };

export class HeaderNotLive extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HeaderNotLive";
  }
}

export class HeaderClosed extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HeaderClosed";
  }
}

export const dormantHeader: HeaderState = { kind: "dormant" };

const idleActivity: Activity = { kind: "idle" };

const liveWithoutActivity = (status: SessionStatus): LiveHeader => {
  return {
    kind: "live",
    status,
    activity: idleActivity,
  };
};

const withActivity = (header: LiveHeader, activity: Activity): LiveHeader => {
  return {
    ...header,
    activity,
  };
};

const tickOf = (activity: Activity): Activity => {
  if (activity.kind === "idle") {
    return activity;
  }
  return { kind: "working", tick: activity.tick + 1 };
};

const applyLiveEvent = (header: LiveHeader, event: HeaderEvent): HeaderState => {
  switch (event.kind) {
    case "session-started":
      return liveWithoutActivity(event.status);
    case "status-changed":
      return { ...header, status: event.status };
    case "work-started":
      return withActivity(header, { kind: "working", tick: 0 });
    case "work-ticked":
      return withActivity(header, tickOf(header.activity));
    case "work-settled":
      return withActivity(header, idleActivity);
    case "session-ended":
      return { kind: "closed" };
  }
};

export const reduceHeader = (state: HeaderState, event: HeaderEvent): HeaderState => {
  if (state.kind === "closed") {
    throw new HeaderClosed(`header received ${event.kind} after the session ended`);
  }
  if (event.kind === "session-ended") {
    return { kind: "closed" };
  }
  if (state.kind === "dormant") {
    if (event.kind === "session-started") {
      return liveWithoutActivity(event.status);
    }
    throw new HeaderNotLive(`header received ${event.kind} before the session started`);
  }
  return applyLiveEvent(state, event);
};
