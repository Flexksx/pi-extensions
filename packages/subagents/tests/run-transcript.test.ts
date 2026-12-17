import assert from "node:assert/strict";
import { test } from "node:test";

import { initTheme } from "@earendil-works/pi-coding-agent";
import { ProcessTerminal, stripTerminalSequences, TuiMainScreen } from "@earendil-works/pi-tui";

import { createTranscript } from "../src/ui/run-browser/transcript.ts";

const usage = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

test("the transcript shows a tool result with its call before the final report", ({ mock }) => {
  initTheme("dark", false);
  const tui = new TuiMainScreen(new ProcessTerminal());
  mock.method(tui, "requestRender", () => {
    return undefined;
  });
  const view = createTranscript(
    [
      { role: "user", content: "Inspect the parser", timestamp: 0 },
      {
        role: "assistant",
        api: "openai-responses",
        provider: "openai",
        model: "child-model",
        content: [{ type: "toolCall", id: "call-1", name: "query", arguments: {} }],
        usage,
        stopReason: "toolUse",
        timestamp: 1,
      },
      {
        role: "toolResult",
        toolName: "query",
        toolCallId: "call-1",
        content: [{ type: "text", text: "Found a parser" }],
        isError: false,
        timestamp: 2,
      },
      {
        role: "assistant",
        api: "openai-responses",
        provider: "openai",
        model: "child-model",
        content: [{ type: "text", text: "The parser uses a loop" }],
        usage,
        stopReason: "stop",
        timestamp: 3,
      },
    ],
    { tui, cwd: process.cwd() },
  );

  const visible = stripTerminalSequences(view.render(72).join("\n"));

  assert.match(
    visible,
    /Inspect the parser[\s\S]+query[\s\S]+Found a parser[\s\S]+The parser uses a loop/,
  );
});
