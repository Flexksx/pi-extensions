#!/usr/bin/env bash
set -euo pipefail

actions=(format check lint test pack publish verify)
packages=()
publishable_packages=()
for directory in packages/*; do
	if [[ -d "$directory" && -f "$directory/package.json" && -f "$directory/Justfile" ]]; then
		packages+=("${directory##*/}")
		if [[ "$(node -p 'require(process.argv[1]).private === true' "./$directory/package.json")" == false ]]; then
			publishable_packages+=("${directory##*/}")
		fi
	fi
done

for action in "${actions[@]}"; do
	action_packages=("${packages[@]}")
	case "$action" in
		pack | publish) action_packages=("${publishable_packages[@]}") ;;
	esac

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
				printf ' %s' "${action_packages[@]}"
				printf '\n\tnixfmt flake.nix\n\toxfmt --write .\n\n'
				;;
			lint)
				printf 'all:'
				printf ' %s' "${action_packages[@]}"
				printf '\n\tnix flake check\n\n'
				;;
			verify)
				printf 'all: (files ".")'
				printf ' %s' "${action_packages[@]}"
				printf '\n\tnix flake check\n\n'
				cat <<'EOF'
# Check formatting without writing to the selected paths.
[positional-arguments]
files +paths:
    #!/usr/bin/env bash
    set -euo pipefail
    for path in "$@"; do
        case "$path" in
            .|./|flake.nix|./flake.nix)
                nixfmt --check flake.nix
                break
                ;;
        esac
    done
    oxfmt --check --no-error-on-unmatched-pattern -- "$@"

EOF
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
				printf ' %s' "${action_packages[@]}"
				printf '\n\n'
				;;
		esac

		for package in "${action_packages[@]}"; do
			printf '# Run `%s` for `%s`.\n' "$action" "$package"
			printf '%s:\n\tcd packages/%s && just %s\n\n' "$package" "$package" "$action"
		done
	} > "$temporary"
	mv "$temporary" "$output"
done
