# Architecture

Odoo Dev Kit is organized as an **Odoo developer platform with a VS Code
front-end**, not as a VS Code extension with Odoo logic sprinkled through it.

The rule that shapes every folder:

> Odoo knowledge must not depend on VS Code, and VS Code must not contain Odoo
> knowledge.

```
 VS Code webview / command palette
              │
              ▼
 webview/ · commands/            adapters into the application
              │
              ▼
 features/                       what the extension does (Odoo behavior)
              │
              ▼
 core/                           pure Odoo domain + ports (no I/O, no vscode)
              ▲
              │
 infrastructure/                 implementations of the ports
```

## Layers

| Layer | May import | Never imports |
| --- | --- | --- |
| `core/` | `shared/` | `vscode`, `child_process`, `fs` |
| `features/` | `core/`, `shared/` | `vscode` |
| `infrastructure/` | `core/`, `shared/`, `vscode`, node builtins | `features/` |
| `webview/`, `commands/` | `app/`, `core/`, `shared/`, `vscode` | `infrastructure/` |
| `app/` | everything — it is the composition root | — |

### `src/core`

Pure Odoo domain, unit-testable without an editor.

- `odoo/project.ts` — the `OdooProject` value: root, `odoo-bin`, python, addons
  paths, version.
- `odoo/command.ts` — `OdooCommandFactory`, the **only** place shell commands
  are built (`run`, `test`, `shell`, `upgradeModules`, `dropDatabase`).
- `odoo/cliOptions.ts` — the odoo-bin option catalog, shared with the sidebar.
- `odoo/paths.ts`, `odoo/version.ts`, `odoo/validation.ts` — normalization,
  branch → version rules, pre-flight checks.
- `server/status.ts` — the server lifecycle state machine.
- `ports.ts` — the interfaces features need from the outside world
  (`ProcessRunner`, `TerminalRunner`, `Notifier`, `FileSystem`, `StateStore`,
  `SettingsReader`, `LanguageModelClient`, …).

### `src/features`

One folder per capability. Each owns its behavior and depends only on `core`
ports, so every one of them can be driven by fakes in a test.

`project` · `server` · `database` · `module` · `tests` · `shell` · `git` · `ai`
· `state`

### `src/infrastructure`

The adapters: `VscodeTerminalRunner`, `NodeProcessRunner`, `SystemPortInspector`,
`NodeFileSystem`, `VscodeNotifier`, `VscodeSettings`, `VscodeStateStore`,
`VscodeLogger`, `CopilotLanguageModel`.

### `src/webview`

`SidebarViewProvider` renders the document and nothing else. `WebviewController`
is the only translator between sidebar messages and feature services.
`protocol.ts` holds the two closed, discriminated unions that make up the
contract; `media/protocol.js` mirrors the names and a unit test fails if the two
drift apart.

### `src/app`

`Application` is the composition root: it constructs every adapter and service
explicitly and hands them out as a typed `Services` record. There is no
container, no string lookup, no `any`.

## Adding a feature

Take "upgrade this module" as the worked example:

1. `core/odoo/command.ts` already knows how to express it
   (`OdooCommandFactory.upgradeModules`).
2. `features/module/ModuleService.ts` owns the behavior.
3. `commands/index.ts` exposes it in the palette (about ten lines).
4. `webview/protocol.ts` + `media/protocol.js` gain one message name if the
   sidebar should trigger it too.

No terminal code, no state plumbing, no giant switch to extend.

## Where configuration comes from

`ProjectService` merges, in decreasing priority:

1. `odooDevKit.*` settings,
2. the sidebar configuration persisted in workspace state,
3. an `odoo-bin` found directly in an open workspace folder.

It then derives the Odoo version — and the conventional `testdb-<version>`
database — from the branch of the first addons repository. That lookup is cached
per repository because it runs on every sidebar edit.

## Testing

- `npm test` — mocha over `out/test/unit`. No editor required: the layering is
  what makes this possible, and a `core`/`features` module that reached for
  `vscode` would fail to load here.
- `npm run test:integration` — `@vscode/test-cli`, for the activation smoke
  test in `src/test/integration`.
