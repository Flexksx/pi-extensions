# @flexksx/pi-header

Renders a Pi session header with model, context, cost and working-directory details.

```sh
pi install npm:@flexksx/pi-header
```

## Design

The extension splits into a pure core and an imperative shell.

- `src/status.ts` holds immutable session facts. Constructors reject invalid values.
- `src/format.ts` turns facts into display text.
- `src/palette.ts` maps tone names to theme colours, so renderers never see `Theme`.
- `src/box.ts` draws the frame and guarantees every rendered line fills the terminal width.
- `src/card.ts` builds the startup card.
- `src/strip.ts` builds the live overlay strip.
- `src/header-state.ts` holds the live header and its work or idle activity.
- `src/session.ts` reads Pi context into session facts.
- `src/index.ts` owns every effect: processes, clock, timers and Pi UI calls.

Renderers take a `Palette` and explicit inputs: facts, version, width and animation frame.
They never read Pi context. That keeps rendering deterministic and testable.
`.dependency-cruiser.cjs` enforces the boundaries in `just lint header`.

## Tests

Tests live in `tests` and run with `just test header`. They cover value construction,
the header activity, palette mapping, session reading and rendered layout.
`tests/fixtures/render-parity.txt` pins the layout at five terminal widths.
