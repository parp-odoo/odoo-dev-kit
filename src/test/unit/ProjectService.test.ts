import * as assert from "assert";

import { FakeFileSystem, FakeProcessRunner, FakeSettings, FakeStateStore, FakeWorkspace } from "./fakes";
import { GitClient } from "../../features/git/GitClient";
import { ProjectService } from "../../features/project/ProjectService";
import { WorkspaceStateService } from "../../features/state/WorkspaceStateService";
import { addonsPathArgument } from "../../core/odoo/project";
import { PersistedState } from "../../shared/types";

function build(options: {
	state?: PersistedState;
	settings?: Record<string, unknown>;
	roots?: string[];
	files?: Record<string, string>;
	branch?: string;
}) {
	const state = new WorkspaceStateService(new FakeStateStore(options.state ?? {}));
	const settings = new FakeSettings(options.settings ?? {});
	const processes = new FakeProcessRunner().respondTo("git rev-parse", {
		stdout: options.branch ?? "",
		exitCode: options.branch ? 0 : 1,
	});
	const project = new ProjectService(
		state,
		settings,
		new FakeWorkspace(options.roots ?? []),
		new FakeFileSystem(options.files ?? {}),
		new GitClient(processes),
	);
	return { project, state, settings, processes };
}

describe("ProjectService", () => {
	it("resolves an empty project when nothing is configured", async () => {
		const { project } = build({});
		const resolved = await project.refresh();

		assert.strictEqual(resolved.odooBin, "odoo-bin");
		assert.strictEqual(resolved.source, "unknown");
		assert.strictEqual(project.isRunnable, false);
	});

	it("reads the sidebar configuration", async () => {
		const { project } = build({
			state: {
				config: {
					odooBinPath: "/home/dev/odoo/odoo-bin",
					pythonVenv: "/home/dev/venv",
					addons: [{ id: 1, name: "community", path: "/home/dev/odoo/addons", enabled: true }],
				},
			},
		});
		const resolved = await project.refresh();

		assert.strictEqual(resolved.source, "sidebar");
		assert.strictEqual(resolved.root, "/home/dev/odoo");
		assert.strictEqual(resolved.pythonPath, "/home/dev/venv/bin/python");
		assert.strictEqual(addonsPathArgument(resolved), "/home/dev/odoo/addons");
		assert.strictEqual(project.isRunnable, true);
	});

	it("lets settings win over the sidebar", async () => {
		const { project } = build({
			state: { config: { odooBinPath: "/sidebar/odoo-bin" } },
			settings: { odooBinPath: "/settings/odoo-bin", addonsPaths: ["/settings/addons"] },
		});
		const resolved = await project.refresh();

		assert.strictEqual(resolved.odooBin, "/settings/odoo-bin");
		assert.strictEqual(resolved.source, "settings");
		assert.strictEqual(addonsPathArgument(resolved), "/settings/addons");
	});

	it("detects odoo-bin in an open workspace folder", async () => {
		const { project } = build({
			roots: ["/work/odoo"],
			files: { "/work/odoo/odoo-bin": "" },
		});
		const resolved = await project.refresh();

		assert.strictEqual(resolved.odooBin, "/work/odoo/odoo-bin");
		assert.strictEqual(resolved.source, "workspace");
	});

	it("notifies listeners only when the project actually changed", async () => {
		const { project, state } = build({});
		let changes = 0;
		project.onDidChangeProject(() => (changes += 1));

		await project.refresh();
		await project.refresh();
		assert.strictEqual(changes, 0);

		await state.patch({ config: { odooBinPath: "/home/dev/odoo/odoo-bin" } });
		await project.refresh();
		assert.strictEqual(changes, 1);
	});

	it("derives the version and default database from the addons repository branch", async () => {
		const { project } = build({
			state: {
				config: {
					odooBinPath: "/home/dev/odoo/odoo-bin",
					addons: [{ id: 1, name: "", path: "/home/dev/odoo/addons", enabled: true }],
				},
			},
			branch: "saas-17.4-my-fix\n",
		});
		const resolved = await project.refresh();

		assert.strictEqual(resolved.version, "saas-17.4");
		assert.strictEqual(resolved.defaultDatabase, "testdb-saas-17.4");
	});

	it("does not detect a database when auto-detection is switched off", async () => {
		const { project } = build({
			state: {
				config: {
					odooBinPath: "/home/dev/odoo/odoo-bin",
					addons: [{ id: 1, name: "", path: "/home/dev/odoo/addons", enabled: true }],
					autoDetectDbName: false,
				},
			},
			branch: "17.0-my-fix\n",
		});
		const resolved = await project.refresh();

		assert.strictEqual(resolved.version, undefined);
		assert.strictEqual(resolved.defaultDatabase, undefined);
	});

	it("lets an explicit defaultDatabase setting win over detection", async () => {
		const { project } = build({
			state: {
				config: {
					odooBinPath: "/home/dev/odoo/odoo-bin",
					addons: [{ id: 1, name: "", path: "/home/dev/odoo/addons", enabled: true }],
				},
			},
			settings: { defaultDatabase: "my-db" },
			branch: "17.0-my-fix\n",
		});

		assert.strictEqual((await project.refresh()).defaultDatabase, "my-db");
	});

	it("caches the branch lookup while the anchor repository stays the same", async () => {
		const { project, processes } = build({
			state: {
				config: {
					odooBinPath: "/home/dev/odoo/odoo-bin",
					addons: [{ id: 1, name: "", path: "/home/dev/odoo/addons", enabled: true }],
				},
			},
			branch: "17.0\n",
		});

		await project.refresh();
		await project.refresh();
		const lookups = processes.calls.filter(call => call.args[0] === "rev-parse").length;
		assert.strictEqual(lookups, 1);

		await project.refresh({ force: true });
		assert.strictEqual(
			processes.calls.filter(call => call.args[0] === "rev-parse").length,
			2,
		);
	});
});
