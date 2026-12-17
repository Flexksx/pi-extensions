import { fuzzyFilter, Input, SelectList, truncateToWidth } from "@earendil-works/pi-tui";

import { sanitizeTerminalLine } from "../shared/terminal-text.ts";

import type { RunSummary } from "../../runtime/live-runs.ts";
import type { KeybindingsManager, Theme } from "@earendil-works/pi-coding-agent";
import type { Component, Focusable, SelectItem, SelectListTheme } from "@earendil-works/pi-tui";

const SEARCH_ROWS = 6;
const MAX_SEARCH_DESCRIPTION_LENGTH = 200;
const SELECT_KEYS = [
  "tui.select.up",
  "tui.select.down",
  "tui.select.pageUp",
  "tui.select.pageDown",
  "tui.select.confirm",
] as const;

export type RunSearchAction =
  | { readonly kind: "close" }
  | {
      readonly kind: "open-run";
      readonly runId: string;
    };

type RunSearchItem = Readonly<Required<SelectItem>>;

type RunSearchResults =
  | { readonly kind: "no-runs" }
  | { readonly kind: "no-matches" }
  | {
      readonly kind: "matches";
      readonly items: readonly [RunSearchItem, ...RunSearchItem[]];
      readonly selectedIndex: number;
    };

export const toRunSearchItem = ({ id, title, task }: RunSummary): RunSearchItem => {
  return {
    value: id,
    label: sanitizeTerminalLine(title),
    description: sanitizeTerminalLine(`${id} · ${task}`)
      .replace(/\s+/g, " ")
      .slice(0, MAX_SEARCH_DESCRIPTION_LENGTH),
  };
};

export const getRunSearchResults = (
  items: readonly RunSearchItem[],
  query: string,
  selectedId?: string,
): RunSearchResults => {
  if (items.length === 0) {
    return { kind: "no-runs" };
  }
  const matches = fuzzyFilter(items.toReversed(), query.trim(), ({ label, description }) => {
    return `${label} ${description}`;
  });
  const first = matches.at(0);
  if (first === undefined) {
    return { kind: "no-matches" };
  }
  const previousIndex = matches.findIndex(({ value }) => {
    return value === selectedId;
  });
  return {
    kind: "matches",
    items: [first, ...matches.slice(1)],
    selectedIndex: Math.max(0, previousIndex),
  };
};

const EMPTY_SEARCH_LABELS = {
  "no-runs": "No runs in this session",
  "no-matches": "No matching runs",
};

export class RunSearchMenu implements Component, Focusable {
  private readonly input = new Input({ placeholder: "Search by title, task, or run ID" });
  private items: readonly RunSearchItem[] = [];
  private list: SelectList;
  private readonly listTheme: SelectListTheme;

  constructor(
    private readonly theme: Theme,
    private readonly keys: KeybindingsManager,
    private readonly onAction: (action: RunSearchAction) => void,
  ) {
    this.listTheme = {
      selectedPrefix: (text) => {
        return theme.fg("accent", text);
      },
      selectedText: (text) => {
        return theme.fg("accent", text);
      },
      description: (text) => {
        return theme.fg("dim", text);
      },
      scrollInfo: (text) => {
        return theme.fg("dim", text);
      },
      noMatch: (text) => {
        return theme.fg("dim", text);
      },
    };
    this.list = this.createList();
  }

  get focused(): boolean {
    return this.input.focused;
  }

  set focused(value: boolean) {
    this.input.focused = value;
  }

  updateRuns(runs: readonly RunSummary[]): void {
    if (
      runs.length === this.items.length &&
      runs.every(({ id }, index) => {
        return this.items[index]?.value === id;
      })
    ) {
      return;
    }
    const selected = this.list.getSelectedItem()?.value;
    this.items = runs.map(toRunSearchItem);
    this.list = this.createList(selected);
  }

  handleInput(data: string): void {
    if (this.keys.matches(data, "tui.select.cancel")) {
      this.onAction({ kind: "close" });
      return;
    }
    if (
      SELECT_KEYS.some((key) => {
        return this.keys.matches(data, key);
      })
    ) {
      this.list.handleInput(data);
      return;
    }
    const query = this.input.getValue();
    this.input.handleInput(data);
    if (query !== this.input.getValue()) {
      this.list = this.createList();
    }
  }

  render(width: number): string[] {
    return [
      this.theme.fg("accent", "Subagent runs"),
      ...this.input.render(width),
      ...this.list.render(width),
      this.theme.fg("dim", "↑↓ select · Enter details · Esc close"),
    ].map((line) => {
      return truncateToWidth(line, width);
    });
  }

  invalidate(): void {
    this.input.invalidate();
    this.list.invalidate();
  }

  private createList(selected?: string): SelectList {
    const results = getRunSearchResults(this.items, this.input.getValue(), selected);
    if (results.kind !== "matches") {
      return new SelectList([], SEARCH_ROWS, {
        ...this.listTheme,
        noMatch: () => {
          return this.theme.fg("dim", EMPTY_SEARCH_LABELS[results.kind]);
        },
      });
    }
    const list = new SelectList([...results.items], SEARCH_ROWS, this.listTheme);
    list.setSelectedIndex(results.selectedIndex);
    list.onSelect = ({ value }) => {
      this.onAction({ kind: "open-run", runId: value });
    };
    return list;
  }
}
