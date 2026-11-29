# Changelog

All notable changes to Odoo Dev Kit are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-11-29

### Added

* Command palette commands: Start / Stop / Restart Odoo Server, Initialize Database, Upgrade Module, Run Odoo Tests, Open Odoo Shell, and Refresh Odoo Project (replacing the `Hello Odoo` sample command).
* `odooDevKit.odooBinPath`, `odooDevKit.pythonPath`, `odooDevKit.addonsPaths`, and `odooDevKit.defaultDatabase` settings.
* A unit test suite (`npm test`) that runs without VS Code, plus an activation smoke test (`npm run test:integration`), and a GitHub Actions CI workflow running them on every push and pull request.
* Contributor docs: `CONTRIBUTING.md`, issue and pull request templates, and a demo GIF in the README.

### Changed

* Reorganized the extension into a feature-oriented architecture: pure Odoo domain (`src/core`), feature services (`src/features`), adapters (`src/infrastructure`), and thin VS Code surfaces (`src/webview`, `src/commands`). See `docs/ARCHITECTURE.md`.
* Replaced the string-keyed service registry and its runtime handler discovery with an explicit, typed `Services` record built in one composition root (`Application`).
* Moved odoo-bin command construction out of the webview into a single `OdooCommandFactory`; the sidebar no longer builds or sends shell command strings.
* Introduced an `OdooProject` abstraction with a resolver that merges settings, sidebar configuration, and workspace detection, and derives the Odoo version from the checked-out branch.
* Made the server lifecycle an explicit state machine (`stopped`, `starting`, `running`, `stopping`, `failed`) owned by `ServerService`; the sidebar renders that state instead of guessing it.
* Replaced the untyped webview message bag with two discriminated unions, mirrored in `media/protocol.js` and checked by a test.

### Fixed

* The sidebar now reports the server as stopped when its terminal is closed or the run finishes. The previous listeners watched a terminal the provider never created, so the indicator stayed lit.
* Sidebar state is persisted before the request that depends on it is handled, so running the server immediately after editing a field uses the new value.
* `npm test` previously failed for lack of a `@vscode/test-cli` configuration; the integration suite now runs with mocha's `bdd` interface.

## [0.1.3]

### Runtime & Execution

* Added explicit service registration before sidebar service initialization to avoid missing handler registration at runtime.
* Refactored sidebar command dispatch to use service handler maps directly.
* Added automatic port cleanup before starting the Odoo server or test runner when a port is configured.
* Updated server and test execution to activate the configured Python virtual environment before running Odoo commands.
* Improved virtualenv path handling so the configuration can accept a venv root, Python executable path, or activation script path.

## [0.1.0]

### UI & Experience

* Added a sidebar-driven Odoo workflow with dedicated `Server`, `Git Control`, and configuration views.
* Added persistent webview state restoration for:

  * Server settings
  * Git history
  * Repository paths
  * Commit message drafts
* Added automatic release notes preview when the extension version changes.
* Added new theme photos and updated extension branding visuals.

### Server Management

* Added server configuration support for:

  * Python virtual environments
  * `odoo-bin`
  * Addons paths
  * Grouped CLI options
* Added automatic Odoo root detection from `odoo-bin`, including auto-population of the `community` addons path.
* Added Odoo run command generation from sidebar settings, with clipboard copy support.
* Added integrated Odoo server execution in VS Code terminals with live running/stopped status feedback.

### Database & Testing

* Added automatic database name resolution based on the first configured addon branch.
* Added a database drop action from the sidebar using the resolved or configured database name.
* Added test command generation and test execution directly from the sidebar.

### Git Integration

* Added automatic registration of the main Odoo repository in Git settings with default `odoo` and `odoo-dev` remotes.
* Added Git operations support, including:

  * Current branch detection
  * Branch checkout
  * Remote update/fetch
  * Branch creation
  * Push and force-push
* Added Git history tracking for created and checked-out branches, including cleanup support.
* Added commit and amend actions across configured repositories.

### AI Features

* Added GitHub Copilot-powered commit message enhancement when Copilot Chat is available.
