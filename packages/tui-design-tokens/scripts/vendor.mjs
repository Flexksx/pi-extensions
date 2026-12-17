import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const directory = resolve("vendor");
const source = new URL(import.meta.resolve("@flexksx/tui-design-tokens"));
const destination = resolve(directory, "tui-design-tokens.js");

await mkdir(directory, { recursive: true });
await copyFile(source, destination);
