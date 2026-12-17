# TUI design tokens

`@flexksx/tui-design-tokens` exports frozen objects for rounded border and divider glyphs. It has no Pi dependency and does not render components, measure terminal cells, or apply themes. Consumers own those decisions.

This package is private. Workspace modules can import it directly for internal use. Published extensions must ship a local copy of any tokens they use rather than declaring this package as a runtime dependency.

Header, Skills Inline, and Subagents use a package-local `#tui-design-tokens` import. It points to the workspace package during development. Before packing, the shared vendoring script copies the token module, and pnpm rewrites that import to the vendored file.

Run `just verify tui-design-tokens` from the workspace root.
