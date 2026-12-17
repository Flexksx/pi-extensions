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
just verify header # lint, test, and pack one extension
just verify files packages/header/src/index.ts flake.nix
just verify # check formatting and verify the whole workspace
```

The pre-commit hook runs `just verify files` on staged files. It reports formatting issues
without rewriting files. Use `just format` to apply fixes.

Every package owns a `Justfile`, a TypeScript configuration, and tests in `packages/<name>/tests`.
Run `just sync` after adding or removing a package to regenerate native Just subcommand completion.

## Release

The [Publish to npm workflow](.github/workflows/publish.yml) verifies the workspace, packs
extensions with unpublished versions, and publishes through npm trusted publishing. It runs
on pushes to `main` and never publishes the private `tui-design-tokens` package.

### One-time setup

1. In GitHub **Settings → Environments**, configure `npm` to allow deployments only from
   the `main` branch. Leave required reviewers disabled for automatic publishing.
2. On npmjs.com, open **Settings → Trusted publishing** for each of `@flexksx/pi-header`,
   `@flexksx/pi-skills-inline`, and `@flexksx/pi-subagents`. Add a GitHub Actions trusted
   publisher with these values:

   | Field                | Value                  |
   | -------------------- | ---------------------- |
   | Organization or user | `Flexksx`              |
   | Repository           | `pi-extensions`        |
   | Workflow filename    | `publish.yml`          |
   | Environment          | `npm`                  |
   | Allowed actions      | Enable **npm publish** |

3. Complete the first successful publish within two days of creating each trusted publisher.
   No `NPM_TOKEN` secret is needed. After the first successful run, set **Publishing access**
   on npm to **Require two-factor authentication and disallow tokens**. This still permits the
   trusted workflow.

### Publish a release

Bump the version and update the changelog of each extension you want to release, then merge into
`main`. The workflow skips versions already on npm. If no versions need publishing, it skips
verification and packing in the publish workflow; the separate Verify workflow still runs.

To retry, open **Actions → Publish to npm → Run workflow**, select `main`, and choose `all`
or a single extension. If a previous run published only some extensions, the retry skips them.

For a manual release from your own npm account, sign in with `npm login`, then run
`just publish header` (or select another public extension).
