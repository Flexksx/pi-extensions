import {
  registerSubagentTool,
  SUBAGENT_RESULT,
} from "./core/run/adapters/inbound/subagent-tool.ts";
import { createLiveRuns } from "./runtime/live-runs.ts";
import { openChildRun } from "./runtime/pi-child-run.ts";
import { mountActiveRunsPanel } from "./ui/active-runs/index.ts";
import { openRunBrowser } from "./ui/run-browser/index.ts";
import { renderRunResult } from "./ui/run-result/index.ts";

import type { SubagentResultDetails } from "./core/run/adapters/inbound/subagent-tool.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default (pi: ExtensionAPI): void => {
  const runs = createLiveRuns();
  let browser: Promise<void> | undefined;

  pi.registerMessageRenderer<SubagentResultDetails>(SUBAGENT_RESULT, (message, _options, theme) => {
    const content = typeof message.content === "string" ? message.content : "";
    return renderRunResult(message.details?.statusLine, content, theme);
  });

  registerSubagentTool(pi, ({ title, task, ...request }) => {
    return runs.launch({ title, task }, () => {
      return openChildRun({
        ...request,
        thinking: pi.getThinkingLevel(),
        recordUsage: (record) => {
          pi.appendUsage({ ...record, kind: "subagent", note: title });
        },
      });
    });
  });

  pi.on("session_start", (_event, ctx) => {
    if (ctx.mode === "tui") {
      mountActiveRunsPanel(ctx.ui, runs);
    }
  });
  pi.on("session_shutdown", async () => {
    await runs.close();
  });
  pi.registerCommand("subagents", {
    description: "Search and control subagent runs in this session",
    async handler(_args, ctx) {
      if (ctx.mode !== "tui") {
        ctx.ui.notify("/subagents requires the terminal UI", "info");
        return;
      }
      if (browser) {
        return;
      }
      browser = openRunBrowser(ctx.ui, runs, ctx.cwd);
      try {
        await browser;
      } finally {
        browser = undefined;
      }
    },
  });
};
