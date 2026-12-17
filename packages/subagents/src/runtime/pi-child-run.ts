import { parse } from "../core/models/domain/model.ts";
import { createChildSession } from "../core/session/adapters/outbound/pi-session.ts";
import { errorText } from "../shared/text.ts";
import { getChildUsage } from "./child-usage.ts";

import type { ChildRun, RunActivity, TranscriptMessage } from "./live-runs.ts";
import type { ThinkingLevel } from "@earendil-works/pi-agent-core";
import type {
  AgentSessionEvent,
  ExtensionContext,
  ToolDefinition,
  UsageRecord,
} from "@earendil-works/pi-coding-agent";

type OpenChildRun = {
  readonly ctx: ExtensionContext;
  readonly context?: string;
  readonly doneWhen: string;
  readonly tools: ToolDefinition[];
  readonly model?: string;
  readonly thinking: ThinkingLevel;
  readonly signal?: AbortSignal;
  readonly recordUsage: (usage: UsageRecord) => void;
};

const isTranscriptMessage = (
  message: Extract<AgentSessionEvent, { type: "message_end" }>["message"],
): message is TranscriptMessage => {
  if (message.role === "user") {
    return true;
  }
  return message.role === "assistant" || message.role === "toolResult";
};

const observeChild = (
  progress: (text: string) => void,
  publish: (activity: RunActivity) => void,
) => {
  let activity: RunActivity = { messages: [], cost: 0, cacheRead: 0 };
  const onEvent = (event: AgentSessionEvent): void => {
    if (event.type === "tool_execution_start") {
      progress(`Using ${event.toolName}`);
      return;
    }
    if (event.type === "message_update" && event.message.role === "assistant") {
      publish({ ...activity, streaming: event.message });
      if (event.assistantMessageEvent.type === "text_delta") {
        progress("Writing");
      }
      return;
    }
    if (event.type !== "message_end") {
      return;
    }
    const { message } = event;
    if (isTranscriptMessage(message)) {
      const usage = message.role === "assistant" ? message.usage : undefined;
      activity = {
        messages: [...activity.messages, message],
        cost: activity.cost + (usage?.cost.total ?? 0),
        cacheRead: activity.cacheRead + (usage?.cacheRead ?? 0),
      };
      publish(activity);
    }
  };
  const settle = (records: readonly UsageRecord[]): void => {
    let cost = 0;
    let cacheRead = 0;
    for (const { usage } of records) {
      cost += usage.cost.total;
      cacheRead += usage.cacheRead;
    }
    publish({ messages: activity.messages, cost, cacheRead });
  };
  return { onEvent, settle };
};

export const openChildRun = async ({
  ctx,
  context,
  doneWhen,
  tools,
  model,
  thinking,
  signal,
  recordUsage,
}: OpenChildRun): Promise<ChildRun> => {
  const session = await createChildSession(
    { ctx, thinkingLevel: thinking, tools },
    model === undefined ? undefined : parse(model),
  );
  const initialModel = session.model;
  if (!initialModel) {
    session.dispose();
    throw new Error("The child session opened without a model");
  }
  const admission = Promise.withResolvers<"started" | "settled">();
  let stopping: Promise<void> | undefined;
  const abort = (): Promise<void> => {
    stopping ??= admission.promise
      .then(async (status) => {
        if (status === "started") {
          await session.abort();
        }
        return undefined;
      })
      .catch((error: unknown) => {
        stopping = undefined;
        throw error;
      });
    return stopping;
  };
  const abortFromTool = (): void => {
    void abort().catch((error: unknown) => {
      ctx.ui.notify(`Could not stop the delegated task: ${errorText(error)}`, "error");
    });
  };

  return {
    async run(task, progress, publishActivity) {
      const observer = observeChild(progress, publishActivity);
      const unsubscribe = session.subscribe(observer.onEvent);
      signal?.addEventListener("abort", abortFromTool, { once: true });
      try {
        if (signal?.aborted) {
          return { kind: "canceled" };
        }
        const prompt = [
          `Task:\n${task}`,
          ...(context?.trim() ? [`Context and inputs:\n${context.trim()}`] : []),
          `Done when:\n${doneWhen}`,
        ].join("\n\n");
        await session.prompt(prompt, {
          expandPromptTemplates: false,
          source: "extension",
          preflightResult: (disposition) => {
            if (disposition === "started") {
              admission.resolve("started");
              progress("Working");
            }
          },
        });
        const last = session.messages.findLast((message) => {
          return message.role === "assistant";
        });
        if (last?.stopReason === "aborted") {
          return { kind: "canceled" };
        }
        if (last?.stopReason === "error") {
          return { kind: "failed", error: last.errorMessage ?? "The child model failed" };
        }
        const result = session.getLastAssistantText()?.trim();
        return result
          ? { kind: "done", result }
          : { kind: "failed", error: "The child finished without a report" };
      } finally {
        admission.resolve("settled");
        signal?.removeEventListener("abort", abortFromTool);
        unsubscribe();
        const records = getChildUsage(session.sessionManager.getEntries(), {
          provider: initialModel.provider,
          model: initialModel.id,
        });
        for (const record of records) {
          recordUsage(record);
        }
        observer.settle(records);
      }
    },
    abort,
    dispose() {
      session.dispose();
    },
  };
};
