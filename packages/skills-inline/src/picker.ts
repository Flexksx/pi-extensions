import { roundedBorder } from "#tui-design-tokens";
import {
  type Component,
  fuzzyFilter,
  Input,
  type Keybinding,
  type KeybindingsManager,
  SelectList,
  truncateToWidth,
  type TUI,
} from "@earendil-works/pi-tui";

import type { Skill } from "./skill.ts";
import type { ExtensionUIContext, Theme } from "@earendil-works/pi-coding-agent";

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

interface PickerUI {
  custom(
    factory: (
      tui: Pick<TUI, "requestRender">,
      theme: Pick<Theme, "fg">,
      keybindings: Pick<KeybindingsManager, "matches">,
      done: (result: PickerResult) => void,
    ) => Component,
    options: Parameters<ExtensionUIContext["custom"]>[1],
  ): Promise<PickerResult>;
}

export const pickSkill = (
  skills: readonly Skill[],
  ctx: { ui: PickerUI },
): Promise<PickerResult> => {
  return ctx.ui.custom(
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
          const horizontal = roundedBorder.horizontal.repeat(innerWidth);
          const topBorder = theme.fg(
            "accent",
            `${roundedBorder.topLeft}${horizontal}${roundedBorder.topRight}`,
          );
          const bottomBorder = theme.fg(
            "accent",
            `${roundedBorder.bottomLeft}${horizontal}${roundedBorder.bottomRight}`,
          );
          const edge = theme.fg("accent", roundedBorder.vertical);
          const rows = [...list.render(innerWidth), ...input.render(innerWidth)];
          return [
            topBorder,
            ...rows.map((row) => {
              return `${edge}${truncateToWidth(row, innerWidth, "", true)}${edge}`;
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
              done({ kind: PickerResultKind.CANCELLED });
              break;
            case "confirm": {
              const selected = list.getSelectedItem();
              if (selected) {
                done({ kind: PickerResultKind.SELECTED, name: selected.value });
              }
              break;
            }
            case "navigate":
              list.handleInput(data);
              tui.requestRender();
              break;
            case "edit-query": {
              const previousQuery = input.getValue();
              input.handleInput(data);
              const query = input.getValue();
              if (query !== previousQuery) {
                list = makeList(query);
              }
              tui.requestRender();
              break;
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
