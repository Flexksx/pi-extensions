const local = "^src/";

module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    {
      name: "status-is-a-leaf",
      severity: "error",
      from: { path: "^src/status\\.ts$" },
      to: { path: local },
    },
    {
      name: "palette-imports-no-local",
      severity: "error",
      from: { path: "^src/palette\\.ts$" },
      to: { path: local },
    },
    {
      name: "format-reads-status-and-palette",
      severity: "error",
      from: { path: "^src/format\\.ts$" },
      to: { path: local, pathNot: "^src/(status|palette)\\.ts$" },
    },
    {
      name: "box-reads-palette-only",
      severity: "error",
      from: { path: "^src/box\\.ts$" },
      to: { path: local, pathNot: "^src/palette\\.ts$" },
    },
    {
      name: "header-state-reads-status-only",
      severity: "error",
      from: { path: "^src/header-state\\.ts$" },
      to: { path: local, pathNot: "^src/status\\.ts$" },
    },
    {
      name: "renderers-read-no-session",
      severity: "error",
      from: { path: "^src/(card|strip)\\.ts$" },
      to: { path: "^src/(session|index)\\.ts$" },
    },
    {
      name: "renderers-import-no-coding-agent",
      severity: "error",
      from: { path: "^src/(box|card|strip)\\.ts$" },
      to: { path: "node_modules/@earendil-works/pi-coding-agent" },
    },
    {
      name: "session-reads-no-renderers",
      severity: "error",
      from: { path: "^src/session\\.ts$" },
      to: { path: "^src/(box|card|strip|index)\\.ts$" },
    },
    {
      name: "only-index-wires",
      severity: "error",
      from: { pathNot: "^src/index\\.ts$" },
      to: { path: "^src/index\\.ts$" },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules" },
    exclude: { path: "^/nix" },
  },
};
