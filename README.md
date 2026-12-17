# Pi extensions

This workspace publishes three independent Pi extensions:

- `@flexksx/pi-header` renders a session header with model, context, cost, and working-directory details.
- `@flexksx/pi-skills-inline` lets a user select and invoke skills with `$` and expands matching `$skill-name` or `/skill-name` references.
- `@flexksx/pi-subagents` runs delegated tasks in separate model contexts and lists them in the `/subagents` run browser.

See [the subagents README](packages/subagents/README.md) for usage and architecture.

## Install

Install one published extension:

```sh
pi install npm:@flexksx/pi-header
```

Install a local package while developing:

```sh
pi install ~/Projects/pi-extensions/packages/header
```

Reload Pi after installing or updating a package:

```text
/reload
```

## Development

Enter the pinned Node 24.22.3 development and test toolchain with `direnv allow` or `nix develop`.
Pi executes a published extension with its own Node runtime. Each package targets Pi 1.7.
Every workspace command runs through `just`:

```sh
just install # installs dependencies and the Git hook
just format # every package
just format header
just lint skills-inline
just test subagents
just verify header
```

Every package owns a `Justfile`, a TypeScript configuration, and tests in `packages/<name>/tests`.
Run `just sync` after adding or removing a package to regenerate native Just subcommand completion.

## Release

Update the target package's `version` and `CHANGELOG.md`, then run:

```sh
just publish header
```
