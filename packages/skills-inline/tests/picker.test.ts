import assert from "node:assert/strict";
import { test } from "node:test";

import { type Component, getKeybindings, type TUI } from "@earendil-works/pi-tui";

import { PickerResultKind, pickSkill } from "../src/picker.ts";

import type { Theme } from "@earendil-works/pi-coding-agent";

const skills = [
  { name: "alpha", path: "/skills/alpha" },
  { name: "alpine", path: "/skills/alpine" },
];

const openPicker = async () => {
  const opened = Promise.withResolvers<Component>();
  const tui: Pick<TUI, "requestRender"> = {
    requestRender: () => {
      return undefined;
    },
  };
  const theme: Pick<Theme, "fg"> = {
    fg(_tone, text) {
      return text;
    },
  };
  const result = pickSkill(skills, {
    ui: {
      custom(factory) {
        return new Promise((resolve) => {
          opened.resolve(factory(tui, theme, getKeybindings(), resolve));
        });
      },
    },
  });
  const overlay = await opened.promise;
  if (overlay.handleInput === undefined) {
    throw new Error("Skill picker does not handle input");
  }
  return { press: overlay.handleInput.bind(overlay), result };
};

void test("moving the query cursor does not reset the highlighted skill", async () => {
  const { press, result } = await openPicker();
  press("a");
  press("\x1b[B");

  press("\x1b[D");
  press("\r");

  assert.deepEqual(await result, { kind: PickerResultKind.SELECTED, name: "alpine" });
});

void test("Tab confirms the highlighted skill", async () => {
  const { press, result } = await openPicker();
  press("\x1b[B");

  press("\t");

  assert.deepEqual(await result, { kind: PickerResultKind.SELECTED, name: "alpine" });
});

void test("neither confirmation key selects a skill when the query has no matches", async () => {
  const { press, result } = await openPicker();
  press("z");

  press("\r");
  press("\t");
  press("\x1b");

  assert.deepEqual(await result, { kind: PickerResultKind.CANCELLED });
});
