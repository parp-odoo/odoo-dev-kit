# Odoo Dev Kit

A VS Code sidebar tool to **quickly run Odoo and manage multiple repositories from one place**.

## Features

### 🖥️ Server
Run and control your Odoo instance
- Configure Odoo addons, CLI options, and environment paths.
- Generate a ready-to-run Odoo command.
- Run / stop the server from the sidebar.
- Drop the current database and re-run the server in one click.
- Auto-detect a default database name from the first addon branch (optional).

### ⚙️ Config
Define everything needed to run Odoo.
- Add multiple addon paths with individual enable/disable toggles.
- Set Python venv and `odoo-bin` paths.
- Toggle CLI flags (dev mode, log level, workers, etc.) per group.

### 🌿 Git Control
Manage branches across all Odoo repositories together.

- Enter a branch name → click ✓ → checks out the branch if found, otherwise falls back to the base version (e.g. 16.0, master).
- Keeps a history of successful checkouts (grouped by version) for Re-checkouts
- Quick actions:
  * **Fetch** → fetch all repos
  * **Branch** → create branch in all repos
  * **Push** → push current branch
  * **Force** → force push (`-f`)

---

### Screenshots
| Config | Server | Git Control |
| --- | --- | --- |
| <img src="assets/images/config.png" alt="Config" width="240" /> | <img src="assets/images/server.png" alt="Server" width="240" /> | <img src="assets/images/git.png" alt="Git Control" width="240" /> |

## Commands

Available from the command palette (`Odoo Dev Kit: …`):

| Command | Description |
| --- | --- |
| Start Odoo Server | Runs `odoo-bin` with the configured options |
| Stop Odoo Server | Interrupts the running server |
| Restart Odoo Server | Stops, then starts again |
| Initialize Database | Drops the database and re-runs the server in install mode |
| Upgrade Module | Restarts the server with `-u <modules>` |
| Run Odoo Tests | Runs `--test-enable` in its own terminal |
| Open Odoo Shell | Opens `odoo-bin shell` against the configured database |
| Refresh Odoo Project | Re-detects `odoo-bin`, the python environment, and the branch version |

## Settings

| Setting | Description |
| --- | --- |
| `odooDevKit.odooBinPath` | Absolute path to `odoo-bin`; overrides the sidebar |
| `odooDevKit.pythonPath` | Virtualenv directory, `bin/python`, or `bin/activate` |
| `odooDevKit.addonsPaths` | Addons paths passed as `--addons-path` |
| `odooDevKit.defaultDatabase` | Database used when the sidebar has none |

When these are empty the extension falls back to the sidebar configuration, and
then to an `odoo-bin` found in an open workspace folder.

## Contributing

The codebase is organized by feature, with the Odoo logic kept independent of
the VS Code API — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```bash
npm install
npm run compile        # type-check and build
npm run lint
npm test               # unit tests, no editor required
npm run test:integration
```

## Library Usage
- **OWL**: used to build the sidebar UI.
- **Codicons** → used for icons in the UI (buttons, actions, indicators)

## License
MIT
