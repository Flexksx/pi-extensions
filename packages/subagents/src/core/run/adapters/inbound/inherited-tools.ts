import { Type } from "typebox";

import type { AgentToolCallOutcome, AgentToolUpdateCallback } from "@earendil-works/pi-agent-core";
import type { ExecuteToolOptions, ToolDefinition } from "@earendil-works/pi-coding-agent";

type CallableTool = {
  name: string;
  label: string;
  description: string;
  parameters: object;
};

type ExecuteParentTool = (
  name: string,
  args: unknown,
  options?: ExecuteToolOptions,
) => Promise<AgentToolCallOutcome>;

export const inheritTools = (
  tools: readonly CallableTool[],
  launcher: string,
  execute: ExecuteParentTool,
) => {
  return tools
    .filter(({ name }) => {
      return name !== launcher;
    })
    .map((tool) => {
      return {
        name: tool.name,
        label: tool.label,
        description: tool.description,
        parameters: Type.Unsafe(tool.parameters),
        async execute(
          _callId: string,
          args: unknown,
          signal?: AbortSignal,
          onUpdate?: AgentToolUpdateCallback,
        ) {
          const outcome = await execute(tool.name, args, { signal, onUpdate });
          return { ...outcome.result, isError: outcome.isError };
        },
      } satisfies ToolDefinition;
    });
};
