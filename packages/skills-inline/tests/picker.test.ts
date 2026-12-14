import assert from "node:assert/strict";
import { test } from "node:test";

import type {
  ExtensionContext,
  ExtensionUIContext,
  KeybindingsManager,
  Theme,
} from "@earendil-works/pi-coding-agent";
import { type Component, getKeybindings, type TUI } from "@earendil-works/pi-tui";

import { PickerResultKind, pickSkill } from "../src/picker.ts";

const skills = [
  { name: "alpha", path: "/skills/alpha" },
  { name: "alpine", path: "/skills/alpine" },
];

const openPicker = async () => {
  const opened = Promise.withResolvers<Component>();
  const tui = {
    requestRender: () => {
      return undefined;
    },
  } as TUI;
  const theme = {
    fg(_tone: string, text: string) {
      return text;
    },
  } as Theme;
  const ui: Pick<ExtensionUIContext, "custom"> = {
    custom(factory) {
      return new Promise((resolve) => {
        const component = factory(tui, theme, getKeybindings() as KeybindingsManager, resolve);
        void Promise.resolve(component).then(opened.resolve, opened.reject);
      });
    },
  };
  const result = pickSkill(skills, { ui } as ExtensionContext);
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
