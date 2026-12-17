import {
  AssistantMessageComponent,
  ToolExecutionComponent,
  UserMessageComponent,
} from "@earendil-works/pi-coding-agent";
import { Container, Spacer } from "@earendil-works/pi-tui";

import { sanitizeTerminalLine } from "../shared/terminal-text.ts";

import type { RunActivity, TranscriptMessage } from "../../runtime/live-runs.ts";
import type { TUI } from "@earendil-works/pi-tui";

type AssistantMessage = Extract<TranscriptMessage, { role: "assistant" }>;
type ToolResult = Extract<TranscriptMessage, { role: "toolResult" }>;

export type TranscriptUI = {
  readonly tui: TUI;
  readonly cwd: string;
};

export const sanitizeTranscriptText = (text: string): string => {
  return text.split(/\r?\n/).map(sanitizeTerminalLine).join("\n");
};

const sanitizeAssistant = (message: AssistantMessage): AssistantMessage => {
  return {
    ...message,
    content: message.content.map((content) => {
      switch (content.type) {
        case "text":
          return { ...content, text: sanitizeTranscriptText(content.text) };
        case "thinking":
          return { ...content, thinking: sanitizeTranscriptText(content.thinking) };
        case "toolCall":
          return content;
      }
    }),
    errorMessage: message.errorMessage && sanitizeTranscriptText(message.errorMessage),
  };
};

const renderAssistant = (
  transcript: Container,
  message: AssistantMessage,
  results: ReadonlyMap<string, ToolResult>,
  { tui, cwd }: TranscriptUI,
): void => {
  transcript.addChild(new AssistantMessageComponent(sanitizeAssistant(message)));
  for (const call of message.content) {
    if (call.type !== "toolCall") {
      continue;
    }
    const component = new ToolExecutionComponent(
      sanitizeTerminalLine(call.name),
      call.id,
      call.arguments,
      { showImages: false },
      undefined,
      tui,
      cwd,
    );
    component.setExpanded(true);
    const result = results.get(call.id);
    if (result) {
      component.updateResult({
        ...result,
        content: result.content.map((content) => {
          return content.type === "text"
            ? { ...content, text: sanitizeTranscriptText(content.text) }
            : content;
        }),
      });
    }
    transcript.addChild(component);
  }
};

export const createTranscript = (
  messages: RunActivity["messages"],
  ui: TranscriptUI,
): Container => {
  const transcript = new Container();
  const results = new Map<string, ToolResult>();
  for (const message of messages) {
    if (message.role === "toolResult") {
      results.set(message.toolCallId, message);
    }
  }
  for (const message of messages) {
    if (message.role === "user") {
      const text =
        typeof message.content === "string"
          ? message.content
          : message.content
              .flatMap((part) => {
                return part.type === "text" ? [part.text] : [];
              })
              .join("\n");
      if (transcript.children.length > 0) {
        transcript.addChild(new Spacer(1));
      }
      transcript.addChild(new UserMessageComponent(sanitizeTranscriptText(text)));
    } else if (message.role === "assistant") {
      renderAssistant(transcript, message, results, ui);
    }
  }
  return transcript;
};

export const updateStreamingMessage = (
  component: AssistantMessageComponent,
  message: AssistantMessage,
): void => {
  component.updateContent(sanitizeAssistant(message), true);
};
