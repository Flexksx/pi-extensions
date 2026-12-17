import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { visibleWidth } from "@earendil-works/pi-tui";

import { MIN_TERMINAL_WIDTH } from "../src/box.ts";
import { renderCard } from "../src/card.ts";
import { renderStrip } from "../src/strip.ts";
import { crowdedStatus, parityStatus, plainPalette, unknownUsageStatus } from "./support/fakes.ts";

import type { LiveHeader } from "../src/header-state.ts";
import type { SessionStatus } from "../src/status.ts";

const FIXTURE_VERSION = "1.7.0";
const FIXTURE_WIDTHS = [100, 80, 60, 40, 20];
const MAX_PROBED_WIDTH = 140;

const liveHeader = (status: SessionStatus): LiveHeader => {
  return { status, activity: "idle" };
};

const fixtureSections = (): Map<string, string[]> => {
  const text = readFileSync(new URL("./fixtures/render-parity.txt", import.meta.url), "utf8");
  const sections = new Map<string, string[]>();
  let current: string[] = [];
  let name = "";
  const flush = () => {
    if (name) {
      sections.set(name, current);
    }
  };
  for (const line of text.replace(/\n$/, "").split("\n")) {
    const heading = /^=== (.+) ===$/.exec(line);
    if (!heading) {
      current.push(line);
      continue;
    }
    flush();
    name = heading[1];
    current = [];
  }
  flush();
  return sections;
};

const sections = fixtureSections();

const assertLinesFill = (width: number, ...renderings: string[][]): void => {
  for (const line of renderings.flat()) {
    if (line === "") {
      continue;
    }
    assert.equal(visibleWidth(line), width, `line is not ${width} columns wide`);
  }
};

for (const width of FIXTURE_WIDTHS) {
  test(`card matches the captured layout at ${width} columns`, () => {
    const rendered = renderCard(liveHeader(parityStatus), plainPalette, FIXTURE_VERSION, width);
    assert.deepEqual(rendered, sections.get(`card ${width}`));
  });

  test(`strip matches the captured layout at ${width} columns`, () => {
    const rendered = renderStrip(liveHeader(parityStatus), plainPalette, FIXTURE_VERSION, width, 0);
    assert.deepEqual(rendered, sections.get(`strip ${width}`));
  });
}

test("card shows the version in its title", () => {
  const rendered = renderCard(liveHeader(parityStatus), plainPalette, "9.9.9", 100);
  assert.ok(
    rendered.some((line) => {
      return line.includes("π 9.9.9");
    }),
  );
});

test("every rendered line fills the terminal width", () => {
  for (const status of [parityStatus, crowdedStatus, unknownUsageStatus]) {
    const header: LiveHeader = { status, activity: "working" };
    for (let width = MIN_TERMINAL_WIDTH; width <= MAX_PROBED_WIDTH; width += 1) {
      assertLinesFill(
        width,
        renderCard(header, plainPalette, FIXTURE_VERSION, width),
        renderStrip(header, plainPalette, FIXTURE_VERSION, width, 3),
      );
    }
  }
});

test("the strip animates while the agent works", () => {
  const working: LiveHeader = { status: parityStatus, activity: "working" };
  const first = renderStrip(working, plainPalette, FIXTURE_VERSION, 100, 0);
  const second = renderStrip(working, plainPalette, FIXTURE_VERSION, 100, 1);
  assert.notDeepEqual(first, second);
});

test("the strip is still while the agent is idle", () => {
  const idle = renderStrip(liveHeader(parityStatus), plainPalette, FIXTURE_VERSION, 100, 7);
  assert.match(idle[1] ?? "", /◆/);
});

test("both renderers show nothing on a terminal below the minimum width", () => {
  const header = liveHeader(parityStatus);
  for (let width = 1; width < MIN_TERMINAL_WIDTH; width += 1) {
    assert.deepEqual(renderCard(header, plainPalette, FIXTURE_VERSION, width), []);
    assert.deepEqual(renderStrip(header, plainPalette, FIXTURE_VERSION, width, 3), []);
  }
});
