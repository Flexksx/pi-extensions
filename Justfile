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

# Rebuild native Just action indexes from `extensions/*` packages.
sync:
    ./.just/sync.sh

# Install workspace dependencies, Git hooks, and action indexes.
install:
    pnpm install --frozen-lockfile
    lefthook install
    just sync
