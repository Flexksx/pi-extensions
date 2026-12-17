import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CustomMessageComponent,
  DefaultResourceLoader,
  initTheme,
  SettingsManager,
} from "@earendil-works/pi-coding-agent";
import { stripTerminalSequences } from "@earendil-works/pi-tui";

import activate from "../src/extension.ts";
import { renderRunResult } from "../src/ui/run-result/index.ts";

test("subagent reports show a heading and only two preview rows, even when expanded", async () => {
  initTheme("dark", false);
  const loader = new DefaultResourceLoader({
    cwd: process.cwd(),
    agentDir: process.cwd(),
    settingsManager: SettingsManager.inMemory(),
    extensionFactories: [activate],
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
  });
  await loader.reload();
  const {
    extensions: [extension],
    errors,
  } = loader.getExtensions();
  assert.deepEqual(errors, []);
  assert.ok(extension);
  const view = new CustomMessageComponent(
    {
      role: "custom",
      customType: "subagent-result",
      content: "trace-build (1) finished:\n\nFirst finding\n\nSecond finding\nThird finding",
      details: { statusLine: "trace-build (1) finished" },
      display: true,
      timestamp: 0,
    },
    extension.messageRenderers.get("subagent-result"),
  );
  view.setExpanded(true);

  const visible = view.render(72).map((line) => {
    return stripTerminalSequences(line).trim();
  });

  assert.deepEqual(visible.filter(Boolean), [
    "⦁ subagent trace-build (1) finished",
    "└ First finding",
    "Second finding",
  ]);
});

test("a long report paragraph wraps within the two-row preview", () => {
  const view = renderRunResult(
    "trace-build (1) finished",
    "trace-build (1) finished:\n\none two three four five six",
    {
      bold: (text) => {
        return text;
      },
      fg: (_token, text) => {
        return text;
      },
    },
  );

  const [, ...preview] = view.render(12);

  assert.deepEqual(preview, ["└ one two", "  three four"]);
});
