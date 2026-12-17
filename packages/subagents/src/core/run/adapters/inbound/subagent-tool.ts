import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

import { errorText, limitReport } from "../../../../shared/text.ts";
import { inheritTools } from "./inherited-tools.ts";

import type { RunTicket } from "../../../../runtime/live-runs.ts";
import type { RunOutcome } from "../../application/use-case.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolDefinition,
} from "@earendil-works/pi-coding-agent";

const LAUNCHER = "subagent";

export const SUBAGENT_RESULT = "subagent-result";
export type SubagentResultDetails = { statusLine: string };

type LaunchSubagent = (request: {
  ctx: ExtensionContext;
  title: string;
  task: string;
  context?: string;
  doneWhen: string;
  tools: ToolDefinition[];
  model?: string;
  signal?: AbortSignal;
}) => RunTicket;

const reportText = (statusLine: string, outcome: RunOutcome): string => {
  switch (outcome.kind) {
    case "done":
      return `${statusLine}:\n\n${limitReport(outcome.result)}`;
    case "failed":
      return `${statusLine}: ${outcome.error}`;
    case "canceled":
      return statusLine;
  }
};

const runStatusLine = (label: string, outcome: RunOutcome): string => {
  const status = outcome.kind === "done" ? "finished" : outcome.kind;
  return `${label} ${status}`;
};

export const registerSubagentTool = (pi: ExtensionAPI, launch: LaunchSubagent): void => {
  pi.registerTool(
    defineTool({
      name: LAUNCHER,
      exposure: "model-only",
      label: "Delegate task",
      description:
        "Run a self-contained task in a separate Pi model context and receive a concise report.",
      promptSnippet:
        "Delegate a bounded task to keep its working context out of the main conversation",
      promptGuidelines: [
        "Use subagent for bounded tasks with a clear result whose intermediate work would clutter the main context. Delegate the task, not a role or persona.",
        "Give subagent a two- or three-word kebab-case title that names the task, enough context and inputs to work without the parent conversation, and observable completion criteria in doneWhen.",
        "In interactive Pi sessions, subagent reports back asynchronously. Continue independent work while it runs; do not assume its result before the report arrives.",
      ],
      reachesTools: () => {
        return "all";
      },
      parameters: Type.Object(
        {
          title: Type.String({
            description:
              "Two or three words in kebab-case naming the task, for example: trace-build-steps.",
          }),
          task: Type.String({ minLength: 1 }),
          context: Type.Optional(Type.String()),
          doneWhen: Type.String({ minLength: 1 }),
          model: Type.Optional(Type.String()),
        },
        { additionalProperties: false },
      ),
      async execute(_callId, params, signal, _onUpdate, ctx) {
        signal?.throwIfAborted();
        const task = params.task.trim();
        const doneWhen = params.doneWhen.trim();
        if (!task || !doneWhen) {
          throw new Error("Both task and doneWhen must be non-blank");
        }
        const tools = inheritTools(ctx.tools, LAUNCHER, ctx.executeTool.bind(ctx));
        const ticket = launch({ ...params, ctx, task, doneWhen, tools, signal });
        const label = `${ticket.title} (${ticket.id})`;
        if (ctx.mode === "tui") {
          void ticket.finished
            .then(({ outcome }) => {
              if (!ticket.isClosed()) {
                const statusLine = runStatusLine(label, outcome);
                pi.sendMessage<SubagentResultDetails>(
                  {
                    customType: SUBAGENT_RESULT,
                    content: reportText(statusLine, outcome),
                    details: { statusLine },
                    display: true,
                  },
                  { deliverAs: "followUp", triggerTurn: true },
                );
              }
              return undefined;
            })
            .catch((error: unknown) => {
              ctx.ui.notify(`Could not deliver ${ticket.id}: ${errorText(error)}`, "error");
            });
          return {
            content: [
              { type: "text", text: `Started ${label}. Its report will arrive separately.` },
            ],
            details: { id: ticket.id },
          };
        }
        const { id, outcome } = await ticket.finished;
        const report = reportText(runStatusLine(label, outcome), outcome);
        if (outcome.kind !== "done") {
          throw new Error(report);
        }
        return { content: [{ type: "text", text: report }], details: { id } };
      },
    }),
  );
};
