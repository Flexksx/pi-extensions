import assert from "node:assert/strict";
import { test } from "node:test";

import { paletteOf, type Tone } from "../src/palette.ts";

import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";

type ThemeStyle = Parameters<Theme["style"]>[1];

const recordingTheme = () => {
  const calls: string[] = [];
  const styles: ThemeStyle[] = [];
  const theme = {
    fg: (color: ThemeColor, text: string): string => {
      calls.push(`fg:${color}`);
      return `[${color}]${text}`;
    },
    style: (text: string, options: ThemeStyle): string => {
      styles.push(options);
      return `<${text}>`;
    },
  };
  return { calls, styles, theme };
};

const expectedColour: Record<Tone, ThemeColor> = {
  text: "text",
  muted: "muted",
  dim: "dim",
  border: "border",
  accent: "accent",
  safe: "success",
  caution: "warning",
  danger: "error",
};

const isTone = (tone: string): tone is Tone => {
  return Object.hasOwn(expectedColour, tone);
};

for (const [tone, colour] of Object.entries(expectedColour)) {
  test(`tone ${tone} uses the ${colour} theme colour`, () => {
    assert.ok(isTone(tone));
    const { theme } = recordingTheme();
    assert.equal(paletteOf(theme).tone(tone, "x"), `[${colour}]x`);
  });
}

test("emphasis uses bold text", () => {
  const { styles, theme } = recordingTheme();
  assert.equal(paletteOf(theme).emphasis("x"), "<x>");
  assert.equal(styles.length, 1);
  assert.equal(styles[0]?.fg, "text");
  assert.equal(styles[0]?.bold, true);
});
