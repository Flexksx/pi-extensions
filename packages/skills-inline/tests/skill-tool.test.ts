import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import {
  DefaultResourceLoader,
  ExtensionRunner,
  type ExtensionAPI,
  ModelRegistry,
  ModelRuntime,
  SessionManager,
  SettingsManager,
} from "@earendil-works/pi-coding-agent";

import activate from "../src/index.ts";

const prepareRun = async (testContext: TestContext, selectedTools = ["read", "skill"]) => {
  const cwd = await mkdtemp(join(tmpdir(), "pi-skills-inline-"));
  testContext.after(async () => {
    return rm(cwd, { force: true, recursive: true });
  });
  const visiblePath = join(cwd, "review.md");
  await writeFile(
    visiblePath,
    "---\nname: review\ndescription: Review a change\n---\nCheck tests.",
  );
  await writeFile(
    join(cwd, "manual.md"),
    "---\nname: manual\ndescription: User only\ndisable-model-invocation: true\n---\nPrivate instructions.",
  );
  const readPrompt = Promise.withResolvers<string>();
  const observePrompt = (pi: ExtensionAPI): void => {
    pi.on("before_agent_start", (event) => {
      return readPrompt.resolve(event.systemPrompt);
    });
  };
  const loader = new DefaultResourceLoader({
    cwd,
    agentDir: cwd,
    settingsManager: SettingsManager.inMemory(),
    extensionFactories: [activate, observePrompt],
    additionalSkillPaths: [cwd],
    noSkills: true,
    noExtensions: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
  });
  await loader.reload();
  const { extensions, runtime, errors } = loader.getExtensions();
  assert.deepEqual(errors, []);
  const runner = new ExtensionRunner(
    extensions,
    runtime,
    cwd,
    SessionManager.inMemory(cwd),
    new ModelRegistry(
      await ModelRuntime.create({
        authPath: join(cwd, "auth.json"),
        modelsPath: null,
        modelsStorePath: join(cwd, "models-cache.json"),
        refreshOnCreate: false,
      }),
    ),
  );
  await runner.emitBeforeAgentStart(
    { messageType: "user", prompt: "Review this" },
    { cwd, selectedTools, skills: loader.getSkills().skills },
  );
  return { runner, prompt: await readPrompt.promise, cwd, visiblePath };
};

test("the active skill tool replaces path-based routing with a catalog of visible names", async (t) => {
  const { prompt, visiblePath } = await prepareRun(t);

  assert.match(prompt, /Call the skill tool/);
  assert.match(prompt, /review: Review a change/);
  assert.ok(!prompt.includes(visiblePath));
  assert.doesNotMatch(prompt, /User only/);
});

test("disabling the skill tool leaves stock Pi routing intact", async (t) => {
  const { prompt, visiblePath } = await prepareRun(t, ["read"]);

  assert.match(prompt, /Use the read tool/);
  assert.ok(prompt.includes(visiblePath));
});

test("the tool loads instructions and a reference base from a registered skill name", async (t) => {
  const { runner, cwd, visiblePath } = await prepareRun(t);
  const tool = runner.getToolDefinition("skill");
  assert.ok(tool);

  const result = await tool.execute(
    "load",
    { skill: "review" },
    undefined,
    undefined,
    runner.createToolContext("load", undefined),
  );

  assert.deepEqual(result.content, [
    {
      type: "text",
      text: `<skill name="review" location="${visiblePath}">\nReferences are relative to ${cwd}.\n\nCheck tests.\n</skill>`,
    },
  ]);
});

test("the tool refuses a user-only skill and a raw filesystem path", async (t) => {
  const { runner, visiblePath } = await prepareRun(t);
  const tool = runner.getToolDefinition("skill");
  assert.ok(tool);
  const ctx = runner.createToolContext("load", undefined);

  await assert.rejects(
    tool.execute("load", { skill: "manual" }, undefined, undefined, ctx),
    /not available/,
  );
  await assert.rejects(
    tool.execute("load", { skill: visiblePath }, undefined, undefined, ctx),
    /not available/,
  );
});
