# Subagents

The `subagent` tool runs a self-contained task in a separate Pi model context. Give it a two- or three-word kebab-case `title` such as `trace-build-steps`, a `task`, and a `doneWhen` completion criterion. Pass any relevant inputs in `context`. An optional `model` override uses `provider/model-id` form.
In the terminal UI, the tool returns the run ID immediately. When the run ends, the chat shows a highlighted status and up to two lines from the report. The parent agent still receives the report as a follow-up message, and `/subagents` shows the full transcript.
In other modes, the tool waits and returns the report directly.

## Terminal UI

- The panel above the editor shows up to two active runs as bullets, plus a count of any remaining runs. It hides when no runs are active.
- `/subagents` opens a fuzzy search across runs in the current session, including finished ones. Search by title, task, or run ID, use the arrow keys to move, and press Enter to open details.
- The details panel streams the child's messages and shows tool calls and results in Pi's message boxes. Scroll with the arrow or page keys, or use the mouse wheel in Pi's fullscreen mode. Home and End jump to the start and end. Ctrl+X stops a running child. Esc returns to search; Esc again closes the browser.
- The details panel shows the child's model cost and reported cached input tokens. When the child settles, Pi records its model usage against the parent session, including for failed or stopped runs. The native footer and `/session` include that usage. Inherited tool calls still run through the parent's tool pipeline; the extension does not re-record their usage from the child transcript.

Run details and transcripts stay in memory until the parent session ends. Model usage follows the parent session's persistence. Tasks share the parent's Pi process and working directory but have separate prompts, context, and provider session IDs. This is not process or filesystem isolation.
The transcript is read-only. The extension does not provide clarification or steering.

## Tools

At launch, each task inherits the parent's callable tools. Calls run through the parent session, including its validation and permission hooks. Pi does not forward model-only or hidden tools. The launcher is model-only, so delegated tasks cannot use it to launch more tasks.

## Module boundaries

`src/extension.ts` connects Pi hooks, the launcher, and the browser.
`src/runtime/live-runs.ts` owns session-scoped run identity and transitions. It exposes snapshots without child session handles.
`src/runtime/pi-child-run.ts` adapts a Pi child session to the run lifecycle. Session creation stays in `src/core/session/adapters/outbound/pi-session.ts`.

UI modules are grouped by concern:

| Module                | Responsibility                                      |
| --------------------- | --------------------------------------------------- |
| `src/ui/active-runs/` | Show active runs above the editor                   |
| `src/ui/run-browser/` | Search session runs and show details in one overlay |
| `src/ui/run-result/`  | Show a compact completion preview in chat           |
| `src/ui/shared/`      | UI utilities reused across concerns                 |

Dependency Cruiser allows imports within a concern and from a concern into `src/ui/shared/`. It rejects imports between concerns and imports from shared UI code back into either concern.

The widget can coexist with either browser page. The browser has one visible page while open, and the details panel requires a selected run. Search receives run summaries, including finished runs. The details panel offers Stop only for running snapshots and emits an action value. The browser asks the registry to stop the run, and the registry rechecks eligibility.

The browser frame uses glyphs from the private workspace package `@flexksx/tui-design-tokens`. The published extension includes its own copy. Subagents owns sizing and Pi theme colors.

Run `just verify subagents` from the workspace root.
