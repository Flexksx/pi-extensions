import { execFileSync } from "node:child_process";

const output = execFileSync("pnpm", ["pack", "--dry-run", "--json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
process.stdout.write(output);
const { files, manifest } = JSON.parse(output);
const paths = files.map(({ path }) => {
  return path;
});
const tests = paths.filter((path) => {
  return /(^|\/)tests\//.test(path);
});

if (tests.length > 0) {
  throw new Error(`Test files must not be published: ${tests.join(", ")}`);
}

const bundledTokens = "vendor/tui-design-tokens.js";
if (
  manifest.imports?.["#tui-design-tokens"] !== `./${bundledTokens}` ||
  !paths.includes(bundledTokens)
) {
  throw new Error("The published extension must resolve its tokens from the tarball");
}
if (manifest.dependencies?.["@flexksx/tui-design-tokens"] !== undefined) {
  throw new Error("The published extension must not depend on the private tokens package");
}
