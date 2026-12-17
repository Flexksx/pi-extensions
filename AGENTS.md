# Pi extensions workspace

## Project map

- `packages/header` publishes `@flexksx/pi-header`, which renders the Pi session header.
  It keeps a pure renderer core in `src` and every Pi effect in `src/index.ts`.
- `packages/skills-inline` publishes `@flexksx/pi-skills-inline`, which selects and invokes installed skills.
- `packages/subagents` publishes `@flexksx/pi-subagents`, which runs child Pi sessions and owns its UI, tools and lifecycle.
- The root is a private pnpm workspace coordinator. It never publishes a Pi extension.

## Commands

Enter the Nix shell with `direnv allow` or `nix develop`.

Run every workspace task through the root `Justfile`:

- `just format [package]`
- `just check [package]`
- `just lint [package]`
- `just test [package]`
- `just pack [package]`
- `just publish <package>`
- `just verify [package]`
- `just verify files <path>...` (read-only formatting check)

Omit `[package]` to run the action for every package. Workspace verification also checks formatting without writing files. The root generates native Just subrecipes from direct subdirectories of `packages/` with both `package.json` and `Justfile`; run `just sync` after adding or removing a package. Adding one needs no root task change.

Each extension owns its own `Justfile`, `tsconfig.json`, package manifest and tests.
Source lives in `packages/<name>/src`, and tests live in `packages/<name>/tests`. Test observable behavior and keep Pi APIs at the boundary.

## Style

Use arrow functions. Every arrow carries a block body with explicit braces and a `return` statement.
The root `oxlint` config enforces this through `eslint/arrow-body-style`.
Switching on a discriminated union beats a ternary chain. A lookup table beats a chain of numeric thresholds.

## Tooling

The root `.oxlintrc.json` and `.oxfmtrc.json` apply to every package, so a package is only linted correctly when its `tsconfig.json` includes the files it ships.
`oxlint` runs with type-aware rules enabled, treats warnings as failures, and enforces the rule set from the `code-quality` skill: no nested ternaries, no empty blocks, no stateless class members and no static-only classes.
The TypeScript compiler checks missing returns and unreachable code, including code after exhaustive switches. The lint config uses the compiler's return check for TypeScript.
It also caps function complexity at 18, block nesting at 3 and parameters at 5; Pi callbacks need 5 parameters, so a wider signature belongs in an options object.
The complexity cap is a ratchet set to the current worst function in `packages/header/src/index.ts`, not a target.
`.oxfmtrc.json` sorts imports and `package.json` keys.
`node:test` declarations return promises, so the root config turns off `typescript/no-floating-promises` under `tests/`.

`pnpm-workspace.yaml` injects a JavaScript TypeScript 5 into `dependency-cruiser`, because the root `typescript` 7 is a native port without a JavaScript API, and `dependency-cruiser` needs that API to follow `.ts` imports.

TypeScript 7 supplies the native `tsc`. Editors get lint and format through the `Oxc` Zed extension and matching `oxlint` and `oxfmt` binaries in the Nix shell; `.zed/settings.json` pins the `tsgo` TypeScript server to the version in the root manifest.
