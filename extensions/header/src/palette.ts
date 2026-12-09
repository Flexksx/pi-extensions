import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";

export type Tone = "text" | "muted" | "dim" | "border" | "accent" | "safe" | "caution" | "danger";

export interface Palette {
  tone(tone: Tone, text: string): string;
  emphasis(text: string): string;
}

const THEME_COLOUR: Record<Tone, ThemeColor> = {
  text: "text",
  muted: "muted",
  dim: "dim",
  border: "border",
  accent: "accent",
  safe: "success",
  caution: "warning",
  danger: "error",
};

export const paletteOf = (theme: Pick<Theme, "fg" | "style">): Palette => {
  return {
    tone: (tone, text) => {
      return theme.fg(THEME_COLOUR[tone], text);
    },
    emphasis: (text) => {
      return theme.style(text, { fg: "text", bold: true });
    },
  };
};
