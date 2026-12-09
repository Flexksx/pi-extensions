#!/usr/bin/env bash
set -euo pipefail

actions=(format check lint test pack publish verify)
mapfile -t packages < <(
	find extensions -mindepth 1 -maxdepth 1 -type d \
		-exec test -f '{}/package.json' \; \
		-exec test -f '{}/Justfile' \; \
		-printf '%f\n' | sort
)

for action in "${actions[@]}"; do
	output=".just/$action/Justfile"
	temporary="${output}.tmp"
	{
		cat <<'EOF'
set working-directory := "../.."

[private]
default:
    just --justfile {{source_file()}} all

EOF

		case "$action" in
			format)
				printf 'all:'
				printf ' %s' "${packages[@]}"
				printf '\n\tnixfmt flake.nix\n\toxfmt --write .\n\n'
				;;
			lint | verify)
				printf 'all:'
				printf ' %s' "${packages[@]}"
				printf '\n\tnix flake check\n\n'
				;;
			publish)
				cat <<'EOF'
all:
	@printf '%s\n' 'Specify a package: just publish <package>' >&2
	exit 1

EOF
				;;
			*)
				printf 'all:'
				printf ' %s' "${packages[@]}"
				printf '\n\n'
				;;
		esac

		for package in "${packages[@]}"; do
			printf '# Run `%s` for `%s`.\n' "$action" "$package"
			printf '%s:\n\tcd extensions/%s && just %s\n\n' "$package" "$package" "$action"
		done
	} > "$temporary"
	mv "$temporary" "$output"
done
