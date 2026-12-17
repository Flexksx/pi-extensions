import path from "node:path";

import {
  type AgentSession,
  createAgentSession,
  DefaultResourceLoader,
  type ExtensionContext,
  getAgentDir,
  ModelRuntime,
  type PromptOptions,
  SessionManager,
  SettingsManager,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";

import { create, format, type ModelReference } from "../../../models/domain/model.ts";
import { parseSessionId } from "../../application/ports.ts";

import type {
  CreateSubagentSession,
  DelegateTask,
  DisposeSubagentSession,
  SessionId,
} from "../../application/ports.ts";
import type { ThinkingLevel } from "@earendil-works/pi-agent-core";

let runtimePromise: Promise<ModelRuntime> | undefined;

const modelRuntime = async (ctx: ExtensionContext): Promise<ModelRuntime> => {
  const agentDir = getAgentDir();
  runtimePromise ??= ModelRuntime.create({
    authPath: path.join(agentDir, "auth.json"),
    modelsPath: path.join(agentDir, "models.json"),
    modelsStorePath: path.join(agentDir, "models-store.json"),
  }).catch((error: unknown) => {
    runtimePromise = undefined;
    throw error;
  });
  const runtime = await runtimePromise;
  for (const id of ctx.modelRegistry.getRegisteredProviderIds()) {
    const native = ctx.modelRegistry.getRegisteredNativeProvider(id);
    const config = ctx.modelRegistry.getRegisteredProviderConfig(id);
    if (native) {
      runtime.registerNativeProvider(native);
    }
    if (config) {
      runtime.registerProvider(id, config);
    }
  }
  return runtime;
};

interface ChildOptions {
  ctx: ExtensionContext;
  thinkingLevel: ThinkingLevel;
  tools: ToolDefinition[];
}

export const createChildSession = async (
  opts: ChildOptions,
  modelReference?: ModelReference,
): Promise<AgentSession> => {
  const { ctx } = opts;
  const reference =
    modelReference ?? (ctx.model ? create(ctx.model.provider, ctx.model.id) : undefined);
  if (!reference) {
    throw new Error("No model: none was given and the main session has none");
  }
  const { provider, id } = reference;

  const runtime = await modelRuntime(ctx);
  if (ctx.modelRegistry.getProviderAuthStatus(provider).source === "runtime") {
    const key = await ctx.modelRegistry.getApiKeyForProvider(provider);
    if (key !== undefined) {
      await runtime.setRuntimeApiKey(provider, key);
    }
  }
  const model = runtime.getModel(provider, id);
  if (!model) {
    throw new Error(`Model ${format(reference)} is not available`);
  }
  if (model.api === "pi-virtual") {
    throw new Error(
      `Model ${format(reference)} is virtual. Pass a physical 'provider/model-id' for this task.`,
    );
  }

  const cwd = ctx.cwd;
  const agentDir = getAgentDir();
  const settingsManager = SettingsManager.inMemory({}, { projectTrusted: ctx.isProjectTrusted() });
  const loader = new DefaultResourceLoader({
    cwd,
    agentDir,
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noContextFiles: true,
    noThemes: true,
    systemPrompt:
      "Complete the delegated task using the supplied context and completion criteria. Return a concise report with the result and anything left unresolved.",
    appendSystemPromptOverride: () => {
      return [];
    },
  });
  await loader.reload();

  const { session } = await createAgentSession({
    cwd,
    agentDir,
    modelRuntime: runtime,
    model,
    thinkingLevel: opts.thinkingLevel,
    settingsManager,
    resourceLoader: loader,
    sessionManager: SessionManager.inMemory(cwd),
    tools: opts.tools.map(({ name }) => {
      return name;
    }),
    customTools: opts.tools,
  });
  await session.bindExtensions({ mode: "print" });
  return session;
};

type PromptSession = {
  readonly isIdle: boolean;
  prompt(text: string, options?: PromptOptions): Promise<void>;
};

export const createTaskDelegationAdapter = (session: PromptSession) => {
  let taskInProgress = false;
  return async (task: string): Promise<void> => {
    if (taskInProgress || !session.isIdle) {
      throw new Error("Cannot delegate a task while the subagent session is busy");
    }
    taskInProgress = true;
    let admitted = false;
    const admission = Promise.withResolvers<void>();
    const submission = session
      .prompt(task, {
        expandPromptTemplates: false,
        source: "extension",
        preflightResult: (disposition) => {
          if (disposition === "started") {
            admitted = true;
            admission.resolve();
          }
        },
      })
      .then(() => {
        if (!admitted) {
          throw new Error("Pi completed prompt submission without starting it");
        }
        return undefined;
      })
      .finally(() => {
        taskInProgress = false;
      });

    return Promise.race([admission.promise, submission]);
  };
};

type TrackedSubagentSession = {
  readonly session: AgentSession;
  readonly submitTask: (task: string) => Promise<void>;
  readonly untrack: () => void;
};

export const createSubagentSessionPorts = (
  childOptions: ChildOptions,
  trackSession: (session: AgentSession) => () => void,
) => {
  const { sessionManager } = childOptions.ctx;
  const parentSessionId = parseSessionId(sessionManager.getSessionId());
  const sessions = new Map<SessionId, TrackedSubagentSession>();

  const requireParentSession = (requestedParentSessionId: SessionId): void => {
    if (
      requestedParentSessionId !== parentSessionId ||
      sessionManager.getSessionId() !== parentSessionId
    ) {
      throw new Error("The parent session changed before the subagent could start");
    }
  };

  const createSubagentSession: CreateSubagentSession = async (request) => {
    requireParentSession(request.parentSessionId);
    const session = await createChildSession(childOptions, request.modelReference);

    try {
      requireParentSession(request.parentSessionId);
      const sessionId = parseSessionId(session.sessionId);
      const untrack = trackSession(session);
      sessions.set(sessionId, {
        session,
        submitTask: createTaskDelegationAdapter(session),
        untrack,
      });
      return { sessionId, modelReference: request.modelReference };
    } catch (error) {
      session.dispose();
      throw error;
    }
  };

  const delegateTask: DelegateTask = async (sessionId, task) => {
    const child = sessions.get(sessionId);
    if (!child) {
      throw new Error("The child session is closed");
    }
    requireParentSession(parentSessionId);
    return child.submitTask(task);
  };

  const disposeSubagentSession: DisposeSubagentSession = (sessionId) => {
    const child = sessions.get(sessionId);
    if (!child) {
      return;
    }
    sessions.delete(sessionId);
    try {
      child.untrack();
    } finally {
      child.session.dispose();
    }
  };

  return { createSubagentSession, delegateTask, disposeSubagentSession };
};
