# Pi extensions workspace

## Project map

- `extensions/header` publishes `pi-header`, which renders the Pi session header.
- `extensions/skills-inline` publishes `pi-skills-inline`, which selects and invokes installed skills.
- `extensions/subagents` publishes `pi-subagents`, which runs child Pi sessions and owns its UI, tools and lifecycle.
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

Omit `[package]` to run the action for every package. The root generates native Just subrecipes from every direct `extensions/*` directory that contains both `package.json` and `Justfile`; run `just sync` after adding or removing a package. Adding one needs no root task change.

Each extension owns its own `Justfile`, `tsconfig.json`, package manifest and tests.
Tests are colocated in `extensions/<name>/tests`. Test observable behavior and keep Pi APIs at the boundary.
