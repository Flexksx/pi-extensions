const local = "^src/";
const feature = "^src/core/[^/]+/";
const domain = `${feature}domain/`;
const application = `${feature}application/`;
const ports = `${application}ports\\.ts$`;
const modelReference = "^src/core/models/domain/model\\.ts$";
const useCases = `${application}use-case\\.ts$`;
const inbound = `${feature}adapters/inbound/`;
const outbound = `${feature}adapters/outbound/`;
const ui = "^src/ui/";
const uiConcern = `${ui}([^/]+)/`;
const sharedUi = `${ui}shared/`;
const composition = "^src/extension\\.ts$";
const liveRuns = "^src/runtime/live-runs\\.ts$";

module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    {
      name: "domain-imports-only-domain",
      severity: "error",
      from: { path: domain },
      to: { pathNot: domain, dependencyTypesNot: ["core"] },
    },
    {
      name: "application-imports-only-domain-and-application",
      severity: "error",
      from: { path: application },
      to: { pathNot: [domain, application], dependencyTypesNot: ["core"] },
    },
    {
      name: "inbound-uses-public-use-cases",
      severity: "error",
      from: { path: [inbound, ui] },
      to: { path: [domain, application], pathNot: useCases },
    },
    {
      name: "inbound-does-not-import-outbound",
      severity: "error",
      from: { path: [inbound, ui] },
      to: { path: outbound },
    },
    {
      name: "outbound-uses-ports-not-use-cases",
      severity: "error",
      from: { path: outbound },
      to: { path: [domain, application], pathNot: [ports, modelReference] },
    },
    {
      name: "outbound-does-not-import-inbound",
      severity: "error",
      from: { path: outbound },
      to: { path: [inbound, ui] },
    },
    {
      name: "session-adapter-builds-sessions-only",
      severity: "error",
      from: { path: "^src/core/session/adapters/outbound/pi-session\\.ts$" },
      to: {
        path: local,
        pathNot: ["^src/core/session/application/ports\\.ts$", modelReference],
      },
    },
    {
      name: "runtime-knows-no-tools-or-ui",
      severity: "error",
      from: { path: "^src/runtime/" },
      to: { path: [inbound, ui, composition] },
    },
    {
      name: "tools-do-not-render",
      severity: "error",
      from: { path: inbound },
      to: { path: [ui, composition] },
    },
    {
      name: "ui-only-renders",
      severity: "error",
      from: { path: ui },
      to: { path: [inbound, composition] },
    },
    {
      name: "ui-concerns-are-independent",
      severity: "error",
      from: { path: uiConcern },
      to: { path: ui, pathNot: [`${ui}$1/`, sharedUi] },
    },
    {
      name: "ui-uses-only-the-live-run-contract",
      severity: "error",
      from: { path: ui },
      to: { path: "^src/runtime/", pathNot: liveRuns },
    },
    {
      name: "only-extension-entry-wires",
      severity: "error",
      from: { pathNot: composition },
      to: { path: composition },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules|^/nix/" },
  },
};
