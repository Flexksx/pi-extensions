import assert from "node:assert/strict";
import { test } from "node:test";

import { type PickerResult, PickerResultKind } from "../src/picker.ts";
import { bindSkillPicker } from "../src/skill-picker-interaction.ts";

import type { Skill } from "../src/skill.ts";

const editorWithPicker = (
  readAvailableSkills: () => readonly Skill[] = () => {
    return [];
  },
) => {
  const draft: string[] = [];
  const failures: unknown[] = [];
  const pickers: PromiseWithResolvers<PickerResult>[] = [];
  const catalogs: (readonly Skill[])[] = [];
  const editor = {
    handleInput: (text: string) => {
      draft.push(text);
      return;
    },
    insertTextAtCursor: (text: string) => {
      draft.push(text);
      return;
    },
  };
  bindSkillPicker({
    editor,
    readAvailableSkills,
    openPicker: (skills) => {
      catalogs.push(skills);
      const picker = Promise.withResolvers<PickerResult>();
      pickers.push(picker);
      return picker.promise;
    },
    requestRender: () => {
      return;
    },
    reportFailure: (error) => {
      failures.push(error);
      return;
    },
  });
  return { editor, draft, failures, pickers, catalogs };
};

void test("skill picker reads a fresh catalog once per interaction", async () => {
  const firstCatalog = [{ name: "nix-ops", path: "/skills/nix-ops" }];
  const nextCatalog = [{ name: "code-quality", path: "/skills/code-quality" }];
  let catalog = firstCatalog;
  let reads = 0;
  const { editor, pickers, catalogs } = editorWithPicker(() => {
    reads += 1;
    return catalog;
  });

  editor.handleInput("$");
  catalog = nextCatalog;
  editor.handleInput("$");
  pickers[0].resolve({ kind: PickerResultKind.CANCELLED });
  await pickers[0].promise;
  editor.handleInput("$");

  assert.deepEqual(catalogs, [firstCatalog, nextCatalog]);
  assert.equal(reads, 2);
});

void test("skill picker ignores a second dollar press while selection is pending", () => {
  const { editor, draft, pickers } = editorWithPicker();

  editor.handleInput("$");
  editor.handleInput("$");

  assert.equal(pickers.length, 1);
  assert.deepEqual(draft, []);
});

void test("skill picker inserts the selected reference and allows another picker", async () => {
  const { editor, draft, pickers } = editorWithPicker();
  editor.handleInput("$");

  pickers[0].resolve({ kind: PickerResultKind.SELECTED, name: "nix-ops" });
  await pickers[0].promise;
  editor.handleInput("$");

  assert.deepEqual(draft, ["$nix-ops "]);
  assert.equal(pickers.length, 2);
});

void test("skill picker cancellation leaves the draft unchanged and allows another picker", async () => {
  const { editor, draft, pickers } = editorWithPicker();
  editor.handleInput("$");

  pickers[0].resolve({ kind: PickerResultKind.CANCELLED });
  await pickers[0].promise;
  editor.handleInput("$");

  assert.deepEqual(draft, []);
  assert.equal(pickers.length, 2);
});

void test("skill picker failure leaves the draft unchanged and allows another picker", async () => {
  const { editor, draft, failures, pickers } = editorWithPicker();
  const error = new Error("picker unavailable");
  editor.handleInput("$");

  pickers[0].reject(error);
  await assert.rejects(pickers[0].promise, error);
  editor.handleInput("$");

  assert.deepEqual(failures, [error]);
  assert.deepEqual(draft, []);
  assert.equal(pickers.length, 2);
});

void test("skill picker delegates non-trigger input even while selection is pending", () => {
  const { editor, draft } = editorWithPicker();
  editor.handleInput("$");

  editor.handleInput("a");

  assert.deepEqual(draft, ["a"]);
});
