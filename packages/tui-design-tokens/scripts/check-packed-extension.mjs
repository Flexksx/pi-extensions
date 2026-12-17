import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const packAndCheck = (destination) => {
  const output = execFileSync("pnpm", ["pack", "--pack-destination", destination, "--json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  process.stdout.write(output);
  const { files, filename } = JSON.parse(output);
  const manifest = JSON.parse(
    execFileSync("tar", ["-xOzf", resolve(destination, filename), "package/package.json"], {
      encoding: "utf8",
    }),
  );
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
};

const requestedDestination = process.argv[2];
const destination = requestedDestination ?? mkdtempSync(join(tmpdir(), "pi-extension-"));
try {
  packAndCheck(destination);
} finally {
  if (requestedDestination === undefined) {
    rmSync(destination, { recursive: true, force: true });
  }
}
