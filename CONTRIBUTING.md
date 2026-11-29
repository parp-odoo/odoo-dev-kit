# Contributing to Odoo Dev Kit

Thanks for helping! Bug reports, ideas and pull requests are all welcome.

## How to help

1. **Fork and clone**

   ```bash
   git clone https://github.com/<your-user>/odoo-dev-kit.git
   cd odoo-dev-kit
   npm install
   ```

2. **Run it**: open the folder in VS Code and press <kbd>F5</kbd> to start an
   Extension Development Host with your changes loaded.

3. **Run the checks** before opening a pull request:

   ```bash
   npm test                  # compiles, lints, then runs the unit tests (no editor needed)
   npm run test:integration  # optional: activation smoke test inside a real VS Code
   ```

4. **Open a pull request** against `master`: keep it focused on one change,
   describe what it fixes or adds, and add a line under `## [Unreleased]` in
   `CHANGELOG.md` when users will notice the change.

## Where things live

The Odoo logic is kept independent of the VS Code API. Read
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before moving code between
`src/core`, `src/features`, `src/infrastructure` and `src/webview`; the
`layering` unit test enforces those boundaries.

## Reporting bugs and asking questions

- Bugs and feature requests: [open an issue](https://github.com/parp-odoo/odoo-dev-kit/issues/new/choose).
- Questions and usage help: [Discussions](https://github.com/parp-odoo/odoo-dev-kit/discussions).
