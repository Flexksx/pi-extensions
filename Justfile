set shell := ["bash", "-euo", "pipefail", "-c"]

mod format '.just/format'
mod check '.just/check'
mod lint '.just/lint'
mod test '.just/test'
mod pack '.just/pack'
mod publish '.just/publish'
mod verify '.just/verify'

[private]
default:
    just --list --list-submodules

# Rebuild native Just action indexes from `packages/*`.
sync:
    ./.just/sync.sh

# Install workspace dependencies, Git hooks, and action indexes.
install:
    pnpm install --frozen-lockfile
    lefthook install
    just sync

# Build npm tarballs for one extension or all public extensions.
release-artifacts destination package="all":
    #!/usr/bin/env bash
    set -euo pipefail
    destination={{quote(destination)}}
    selected={{quote(package)}}
    case "$selected" in
        all) packages=(header skills-inline subagents) ;;
        header|skills-inline|subagents) packages=("$selected") ;;
        *) echo 'Choose all, header, skills-inline, or subagents.' >&2; exit 1 ;;
    esac
    mkdir -p "$destination"
    destination="$(realpath "$destination")"
    for package in "${packages[@]}"; do
        (cd "packages/$package" && node ../tui-design-tokens/scripts/check-packed-extension.mjs "$destination")
    done
