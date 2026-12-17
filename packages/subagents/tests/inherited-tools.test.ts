import assert from "node:assert/strict";
import { test } from "node:test";

import { inheritTools } from "../src/core/run/adapters/inbound/inherited-tools.ts";

const describe = (name: string) => {
  return { name, label: name, description: name, parameters: { type: "object" } };
};

test("inheritTools_includes parent tools but not the launcher", () => {
  const tools = inheritTools(
    [describe("read"), describe("subagent"), describe("custom_tool")],
    "subagent",
    () => {
      assert.fail("Listing tools must not execute them");
    },
  );

  assert.deepEqual(
    tools.map(({ name }) => {
      return name;
    }),
    ["read", "custom_tool"],
  );
});

test("inheritTools_forwards the call and preserves a blocked result", async () => {
  const [tool] = inheritTools([describe("write")], "subagent", (name, args, options) => {
    assert.equal(name, "write");
    assert.deepEqual(args, { path: "notes.md" });
    assert.deepEqual(options, { signal: undefined, onUpdate: undefined });
    return Promise.resolve({
      toolCall: { type: "toolCall", id: "parent/1", name, arguments: {} },
      result: { content: [{ type: "text", text: "Permission denied" }], details: {} },
      isError: true,
    });
  });

  assert.ok(tool);
  const result = await tool.execute("child/1", { path: "notes.md" });

  assert.deepEqual(result, {
    content: [{ type: "text", text: "Permission denied" }],
    details: {},
    isError: true,
  });
});
