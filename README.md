# Odoo Dev Kit

Run Odoo and switch branches across all your repos from one VS Code sidebar.

[![CI](https://github.com/parp-odoo/odoo-dev-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/parp-odoo/odoo-dev-kit/actions/workflows/ci.yml)
[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/ParthPatel.odoo-dev-kit?label=VS%20Code%20Marketplace)](https://marketplace.visualstudio.com/items?itemName=ParthPatel.odoo-dev-kit)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<p align="center"><img src="docs/demo.gif" alt="Odoo Dev Kit demo: point it at odoo-bin, pick a database and a module, click Run and the server starts in the VS Code terminal" width="800"></p>

```bash
code --install-extension ParthPatel.odoo-dev-kit
```

Or install it from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ParthPatel.odoo-dev-kit).

## Why

Working on Odoo means juggling long `odoo-bin` command lines, a virtualenv,
several addons repositories that must sit on matching branches, and a fresh
database for every task. Odoo Dev Kit keeps all of that in one sidebar: fill in
the fields once, then run, reinitialize, test, or switch branches with a click.

## Quick start

1. Open the **Odoo Dev Kit** view in the activity bar.
2. On the **Config** page (⚙), set your **Python venv** and the path to
   **odoo-bin**. The `community/addons` path is filled in for you; add
   `enterprise` or your own addons with **+**.
3. On the **Server** page, set the database (`-d`) and the modules to install
   (`-i`) or update (`-u`), then press **▶ Run**.

The server runs in a VS Code terminal named *Odoo Server*. The status dot turns
green while it runs, and **■** stops it.

## Features

### Server

- Run, stop and restart Odoo with the options you picked: no command line to
  type or remember.
- **Reinitialize** (🗑): drop the database and start again in install mode.
- Detects the database name from the checked-out branch (`master` →
  `testdb-master`, `17.0-my-fix` → `testdb-17.0`), so every branch gets its own
  database.
- Enable or disable each addons path per run.
- **Run Test** runs `--test-enable` with your test tags in a separate
  terminal, on its own port.
- Frees the configured HTTP port before starting, so a crashed server does not
  block the next run.

### Config

- Python virtualenv as a folder, a `bin/python` path, or a `bin/activate`
  script. It is activated before every run.
- Several addons paths, each with an on/off switch.
- Every common `odoo-bin` flag, grouped like `odoo-bin --help` (Server,
  Developer, Database, Demo Data, HTTP, Multiprocessing). Tick an option to
  show it on the Server page.

### Git Control

Work on the same branch in every repository (community, enterprise, your own)
at once.

- Type a branch name and press **✓**: each repository checks it out, or falls
  back to its base version (`17.0`, `saas-17.4`, `master`) when the branch does
  not exist there, then rebases on the latest base version.
- **Fetch** every repository, create a **Branch** in each repository that has
  unpushed work, or **Force Push** them all, in one click.
- **Commit** or **Amend** with a message from the sidebar. With GitHub Copilot
  Chat installed, **Improve** rewrites the message in the Odoo commit style.
- Checkout history, grouped by version, so you can switch back to any branch
  in one click.

<details>
<summary>Screenshots</summary>

| Config | Server | Git Control |
| --- | --- | --- |
| <img src="assets/images/config.png" alt="Config page" width="240" /> | <img src="assets/images/server.png" alt="Server page" width="240" /> | <img src="assets/images/git.png" alt="Git Control page" width="240" /> |

</details>

## Commands

All of these are available from the Command Palette, under `Odoo Dev Kit: …`.

| Command | What it does |
| --- | --- |
| Start Odoo Server | Runs `odoo-bin` with the configured options |
| Stop Odoo Server | Interrupts the running server |
| Restart Odoo Server | Stops, then starts again |
| Initialize Database | Drops the database and re-runs the server in install mode |
| Upgrade Module | Restarts the server with `-u <modules>` |
| Run Odoo Tests | Runs `--test-enable` in its own terminal |
| Open Odoo Shell | Opens `odoo-bin shell` on the configured database |
| Refresh Odoo Project | Re-detects `odoo-bin`, the Python environment and the branch version |

## Settings

Optional. When a setting is empty, the extension uses the sidebar
configuration, then an `odoo-bin` found at the root of an open workspace
folder.

| Setting | Description |
| --- | --- |
| `odooDevKit.odooBinPath` | Absolute path to `odoo-bin`; overrides the sidebar |
| `odooDevKit.pythonPath` | Virtualenv directory, `bin/python`, or `bin/activate` |
| `odooDevKit.addonsPaths` | Addons paths passed as `--addons-path` |
| `odooDevKit.defaultDatabase` | Database used when the sidebar has none |

## Requirements

- VS Code 1.74 or newer.
- A local Odoo source checkout with its Python virtualenv, and PostgreSQL.
- `git` on your `PATH` for Git Control.
- Optional: [GitHub Copilot Chat](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat)
  for **Improve** commit messages.

## Contributing

Bug reports, ideas and pull requests are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md) to get set up and run the tests, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the code is organized.
Questions go to [Discussions](https://github.com/parp-odoo/odoo-dev-kit/discussions).

## License

[MIT](LICENSE)
