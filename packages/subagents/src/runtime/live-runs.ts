import { errorText } from "../shared/text.ts";

import type { RunOutcome } from "../core/run/application/use-case.ts";
import type { AgentMessage } from "@earendil-works/pi-agent-core";

const RUN_TITLE = /^[a-z0-9]+(?:-[a-z0-9]+){1,2}$/;

type RunTask = {
  readonly title: string;
  readonly task: string;
};

export type RunSummary = RunTask & { readonly id: string };
export type TranscriptMessage = Extract<
  AgentMessage,
  { role: "user" | "assistant" | "toolResult" }
>;
export type RunActivity = {
  readonly messages: readonly TranscriptMessage[];
  readonly streaming?: Extract<TranscriptMessage, { role: "assistant" }>;
  readonly cost: number;
  readonly cacheRead: number;
};

type RunIdentity = RunSummary & { readonly activity?: RunActivity };
type StartingRun = RunSummary & { readonly kind: "starting"; readonly activity?: never };
type RunningRun = RunIdentity & { readonly kind: "running"; readonly progress: string };
type StoppingRun = RunIdentity & { readonly kind: "stopping"; readonly progress: string };
type FinishedRun = RunIdentity & { readonly kind: "finished"; readonly outcome: RunOutcome };

export type ActiveRunSnapshot = StartingRun | RunningRun | StoppingRun;
export type RunSnapshot = ActiveRunSnapshot | FinishedRun;

export type RunTicket = {
  readonly id: string;
  readonly title: string;
  readonly finished: Promise<FinishedRun>;
  isClosed(): boolean;
};

export type ChildRun = {
  run(
    task: string,
    progress: (text: string) => void,
    publishActivity: (activity: RunActivity) => void,
  ): Promise<RunOutcome>;
  abort(): Promise<void>;
  dispose(): void;
};

type ActiveRunEntry = StartingRun | ((RunningRun | StoppingRun) & { session: ChildRun });
type RunEntry = ActiveRunEntry | FinishedRun;

const activeSnapshot = (entry: ActiveRunEntry): ActiveRunSnapshot => {
  if (entry.kind === "starting") {
    return entry;
  }
  const { session: _session, ...view } = entry;
  return view;
};

const snapshot = (entry: RunEntry): RunSnapshot => {
  if (entry.kind === "finished") {
    return entry;
  }
  return activeSnapshot(entry);
};

export const createLiveRuns = () => {
  const entries = new Map<string, RunEntry>();
  const settling = new Map<string, Promise<FinishedRun>>();
  const listeners = new Set<() => void>();
  let sequence = 0;
  let closed = false;

  const publish = (entry: RunEntry): void => {
    if (closed) {
      return;
    }
    entries.set(entry.id, entry);
    for (const listener of listeners) {
      listener();
    }
  };

  const execute = async (
    identity: RunSummary,
    open: () => Promise<ChildRun>,
  ): Promise<RunOutcome> => {
    const session = await open();
    try {
      if (closed) {
        return { kind: "canceled" };
      }
      publish({ ...identity, kind: "running", session, progress: "Preparing task" });
      const updateProgress = (progress: string): void => {
        const current = entries.get(identity.id);
        if (current?.kind === "running" && current.progress !== progress) {
          publish({ ...current, progress });
        }
      };
      const updateActivity = (activity: RunActivity): void => {
        const current = entries.get(identity.id);
        if (current?.kind === "running" || current?.kind === "stopping") {
          publish({ ...current, activity });
        }
      };
      return await session.run(identity.task, updateProgress, updateActivity);
    } finally {
      session.dispose();
    }
  };

  return {
    launch({ title, task }: RunTask, open: () => Promise<ChildRun>): RunTicket {
      if (closed) {
        throw new Error("The parent session has closed");
      }
      if (!RUN_TITLE.test(title)) {
        throw new Error("A run title must contain two or three words in kebab-case");
      }
      const id = `run-${++sequence}`;
      const identity = { id, title, task };
      publish({ ...identity, kind: "starting" });
      const finished = execute(identity, open)
        .catch((error: unknown): RunOutcome => {
          return { kind: "failed", error: errorText(error) };
        })
        .then((outcome): FinishedRun => {
          settling.delete(id);
          const activity = entries.get(id)?.activity;
          const run = {
            ...identity,
            kind: "finished" as const,
            outcome,
            ...(activity && { activity }),
          };
          publish(run);
          return run;
        });
      settling.set(id, finished);
      return {
        id,
        title: identity.title,
        finished,
        isClosed: () => {
          return closed;
        },
      };
    },
    find(id: string): RunSnapshot | undefined {
      const entry = entries.get(id);
      return entry === undefined ? undefined : snapshot(entry);
    },
    list(): RunSnapshot[] {
      return [...entries.values()].map(snapshot);
    },
    listSummaries(): RunSummary[] {
      return [...entries.values()].map(({ id, title, task }) => {
        return { id, title, task };
      });
    },
    listActive(): ActiveRunSnapshot[] {
      return [...entries.values()]
        .filter((entry) => {
          return entry.kind !== "finished";
        })
        .map(activeSnapshot);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        return listeners.delete(listener);
      };
    },
    async stop(id: string): Promise<void> {
      const entry = entries.get(id);
      if (entry?.kind !== "running") {
        return;
      }
      const stopping = { ...entry, kind: "stopping" as const };
      publish(stopping);
      try {
        await entry.session.abort();
      } catch (error) {
        const current = entries.get(id);
        if (current?.kind === "stopping") {
          publish({ ...current, kind: "running" });
        }
        throw error;
      }
    },
    async close(): Promise<void> {
      closed = true;
      const ending = [...entries.values()];
      listeners.clear();
      try {
        await Promise.all(
          ending.map(async (entry) => {
            if (entry.kind === "running" || entry.kind === "stopping") {
              const finished = settling.get(entry.id);
              await entry.session.abort();
              await finished;
            }
          }),
        );
      } finally {
        entries.clear();
      }
    },
  };
};

export type LiveRuns = ReturnType<typeof createLiveRuns>;
