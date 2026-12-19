# Contributing

Thanks for considering a contribution to System Analysis Toolkit.

## Getting started

1. Fork the repository and clone your fork.
2. Use Node.js 20 or newer (the project is ESM-only).
3. Nothing to install - there are no dependencies.
4. Run the tests before and after your change:

```bash
node --test
```

## How to contribute

- **Bug reports** - open an issue with the command you ran, the expected result, the actual result and your Node.js version.
- **Feature requests** - describe the analysis workflow you are trying to support. Small, focused scope is preferred.
- **Pull requests** - keep them small and focused. Include tests for new behaviour and update the README when the CLI or public API changes.

## Code style

- ES modules (`import` / `export`), no CommonJS.
- No external dependencies - use the Node.js standard library.
- Keep domain modules free of CLI concerns; the CLI only orchestrates them.
- Validate user input with clear, actionable error messages.
- Prefer pure functions that take a store document and return the changed record.

## Tests

Every module has a `test/<module>.test.js` file using `node:test` and `node:assert`. The CLI has a smoke test that spawns a child process against a temporary directory. A pull request is ready when `node --test` passes from the repository root.

## Commit messages

Use short, imperative subjects, for example:

```text
Add requirement status filter
Fix ERD cardinality validation
```

## License

By contributing you agree that your contribution is licensed under the MIT License.
