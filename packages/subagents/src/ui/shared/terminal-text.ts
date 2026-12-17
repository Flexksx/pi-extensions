import { replaceControlCharacters, stripTerminalSequences } from "@earendil-works/pi-tui";

export const sanitizeTerminalLine = (text: string): string => {
  return replaceControlCharacters(stripTerminalSequences(text));
};
