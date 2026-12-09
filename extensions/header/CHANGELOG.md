# Changelog

## [Unreleased]

- Stop the working spinner on `agent_settled`, so it keeps spinning during retries and compaction.
- Render nothing on terminals narrower than eight columns instead of overflowing.
- Report overlay failures through `ui.notify` instead of swallowing them.
- Split the extension into a pure core and an imperative shell, and add tests.

## [0.1.0]

- Initial release.
