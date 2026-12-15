const local = "^src/";

module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    {
      name: "leaves-import-nothing-local",
      severity: "error",
      from: { path: "^src/(agents|protocol|text|tool-proxy)\\.ts$" },
      to: { path: local },
    },
    {
      name: "run-is-domain-state",
      severity: "error",
      from: { path: "^src/run\\.ts$" },
      to: { path: local, pathNot: "^src/(agents|protocol)\\.ts$" },
    },
    {
      name: "run-adapter-builds-sessions-only",
      severity: "error",
      from: { path: "^src/core/run/adapters\\.ts$" },
      to: { path: local, pathNot: "^src/(agents|core/run/ports)\\.ts$" },
    },
    {
      name: "manager-knows-no-tools-or-ui",
      severity: "error",
      from: { path: "^src/manager\\.ts$" },
      to: { path: "^src/(tools|ui)/|^src/(command|index)\\.ts$" },
    },
    {
      name: "tools-do-not-render",
      severity: "error",
      from: { path: "^src/tools/" },
      to: { path: "^src/ui/|^src/(command|index|core/run/adapters)\\.ts$" },
    },
    {
      name: "ui-only-renders",
      severity: "error",
      from: { path: "^src/ui/" },
      to: { path: "^src/tools/|^src/(manager|core/run/adapters|tool-proxy|command|index)\\.ts$" },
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
    exclude: { path: "^/nix|node_modules" },
  },
};
