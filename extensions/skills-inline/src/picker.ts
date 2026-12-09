import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { fuzzyFilter, Input, SelectList, truncateToWidth } from "@earendil-works/pi-tui";

import type { Skill } from "./skill.ts";

export enum PickerResultKind {
  SELECTED,
  CANCELLED,
}

export type PickerResult =
  | { kind: PickerResultKind.SELECTED; name: string }
  | { kind: PickerResultKind.CANCELLED };

export const pickSkill = (skills: Skill[], ctx: ExtensionContext): Promise<PickerResult> => {
  return ctx.ui.custom<PickerResult>(
    (tui, theme, keybindings, done) => {
      const input = new Input({ prompt: "$" });
      input.focused = true;
      const selectionKeys = [
        "tui.select.up",
        "tui.select.down",
        "tui.select.pageUp",
        "tui.select.pageDown",
        "tui.select.confirm",
      ] as const;
      const makeList = (query: string) => {
        const matches = fuzzyFilter(skills, query, (skill) => {
          return skill.name;
        });
        const list = new SelectList(
          matches.map((skill) => {
            return {
              value: skill.name,
              label: skill.name,
              description: skill.description,
            };
          }),
          7,
          {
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
          },
        );
        list.onSelect = (item) => {
          done({ kind: PickerResultKind.SELECTED, name: item.value });
        };
        return list;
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
          if (keybindings.matches(data, "tui.select.cancel")) {
            done({ kind: PickerResultKind.CANCELLED });
          } else if (keybindings.matches(data, "tui.input.tab")) {
            const selected = list.getSelectedItem();
            if (selected) {
              done({ kind: PickerResultKind.SELECTED, name: selected.value });
            }
          } else if (
            selectionKeys.some((key) => {
              return keybindings.matches(data, key);
            })
          ) {
            list.handleInput(data);
          } else {
            input.handleInput(data);
            list = makeList(input.getValue());
          }
          tui.requestRender();
        },
      };
    },
    {
      overlay: true,
      overlayOptions: { anchor: "bottom-center", width: "90%", margin: { bottom: 4 } },
    },
  );
};
