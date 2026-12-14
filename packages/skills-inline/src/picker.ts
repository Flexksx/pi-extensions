import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import {
  fuzzyFilter,
  Input,
  type Keybinding,
  SelectList,
  truncateToWidth,
} from "@earendil-works/pi-tui";

import type { Skill } from "./skill.ts";

type PickerAction = "cancel" | "confirm" | "navigate" | "edit-query";

const PICKER_CONTROLS = [
  ["tui.select.cancel", "cancel"],
  ["tui.input.tab", "confirm"],
  ["tui.select.up", "navigate"],
  ["tui.select.down", "navigate"],
  ["tui.select.pageUp", "navigate"],
  ["tui.select.pageDown", "navigate"],
  ["tui.select.confirm", "confirm"],
] as const satisfies readonly (readonly [Keybinding, PickerAction])[];

const VISIBLE_SKILLS = 7;

export enum PickerResultKind {
  SELECTED,
  CANCELLED,
}

export type PickerResult =
  | { kind: PickerResultKind.SELECTED; name: string }
  | { kind: PickerResultKind.CANCELLED };

export const pickSkill = (
  skills: readonly Skill[],
  ctx: ExtensionContext,
): Promise<PickerResult> => {
  return ctx.ui.custom<PickerResult>(
    (tui, theme, keybindings, done) => {
      const input = new Input({ prompt: "$" });
      input.focused = true;
      const items = skills.map(({ name, description }) => {
        return { value: name, label: name, description };
      });
      const makeList = (query: string) => {
        const matches = fuzzyFilter(items, query, (item) => {
          return item.label;
        });
        return new SelectList(matches, VISIBLE_SKILLS, {
          selectedPrefix: (text) => {
            return theme.fg("accent", text);
          },
          selectedText: (text) => {
            return theme.fg("accent", text);
          },
          description: (text) => {
            return theme.fg("muted", text);
          },
          scrollInfo: (text) => {
            return theme.fg("dim", text);
          },
          noMatch: (text) => {
            return theme.fg("dim", text);
          },
        });
      };
      let list = makeList("");
      return {
        focused: true,
        capturesViewportInput: true,
        render(width: number) {
          const innerWidth = Math.max(1, width - 2);
          const topBorder = theme.fg("accent", `╭${"─".repeat(innerWidth)}╮`);
          const bottomBorder = theme.fg("accent", `╰${"─".repeat(innerWidth)}╯`);
          const rows = [...list.render(innerWidth), ...input.render(innerWidth)];
          return [
            topBorder,
            ...rows.map((row) => {
              return `${theme.fg("accent", "│")}${truncateToWidth(row, innerWidth, "", true)}${theme.fg("accent", "│")}`;
            }),
            bottomBorder,
          ];
        },
        invalidate() {
          list.invalidate();
        },
        handleInput(data: string) {
          const control = PICKER_CONTROLS.find(([key]) => {
            return keybindings.matches(data, key);
          });
          const action = control?.[1] ?? "edit-query";
          switch (action) {
            case "cancel":
              return done({ kind: PickerResultKind.CANCELLED });
            case "confirm": {
              const selected = list.getSelectedItem();
              if (selected) {
                return done({ kind: PickerResultKind.SELECTED, name: selected.value });
              }
              return;
            }
            case "navigate":
              list.handleInput(data);
              return tui.requestRender();
            case "edit-query": {
              const previousQuery = input.getValue();
              input.handleInput(data);
              const query = input.getValue();
              if (query !== previousQuery) {
                list = makeList(query);
              }
              return tui.requestRender();
            }
          }
        },
      };
    },
    {
      overlay: true,
      overlayOptions: { anchor: "bottom-center", width: "90%", margin: { bottom: 4 } },
    },
  );
};
