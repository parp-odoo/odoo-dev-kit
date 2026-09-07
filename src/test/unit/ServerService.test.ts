import * as assert from "assert";

import {
	FakeFileSystem,
	FakePortInspector,
	FakeProcessRunner,
	FakeSettings,
	FakeStateStore,
	FakeTerminalRunner,
	FakeWorkspace,
} from "./fakes";
import { GitClient } from "../../features/git/GitClient";
import { PersistedState } from "../../shared/types";
import { ProjectService } from "../../features/project/ProjectService";
import { ServerService } from "../../features/server/ServerService";
import { ServerStatus } from "../../core/server/status";
import { WorkspaceStateService } from "../../features/state/WorkspaceStateService";
import { ConfigurationError } from "../../shared/errors";

const CONFIGURED_STATE: PersistedState = {
	config: {
		odooBinPath: "/home/dev/odoo/odoo-bin",
		addons: [{ id: 1, name: "community", path: "/home/dev/odoo/addons", enabled: true }],
		cliOptions: { Server: { database: true } },
	},
	params: { database: "testdb-17.0", "http-port": "8069" },
};

async function build(initialState: PersistedState = CONFIGURED_STATE) {
	const state = new WorkspaceStateService(new FakeStateStore(initialState));
	const project = new ProjectService(
		state,
		new FakeSettings(),
		new FakeWorkspace(),
		new FakeFileSystem(),
		new GitClient(new FakeProcessRunner().respondWith({ exitCode: 1 })),
	);
	await project.refresh();

	const terminals = new FakeTerminalRunner();
	const ports = new FakePortInspector();
	const server = new ServerService(project, state, terminals, ports);

	const statuses: ServerStatus[] = [];
	server.onDidChangeStatus(snapshot => statuses.push(snapshot.status));

	return { server, terminals, ports, statuses, state, project };
}

describe("ServerService", () => {
	it("starts stopped", async () => {
		const { server } = await build();
		assert.strictEqual(server.status.status, "stopped");
	});

	it("frees the port, runs the command, and reports running", async () => {
		const { server, terminals, ports, statuses } = await build();

		const command = await server.start();

		assert.deepStrictEqual(ports.killed, ["8069"]);
		assert.deepStrictEqual(statuses, ["starting", "running"]);
		assert.strictEqual(terminals.executed.length, 1);
		assert.strictEqual(terminals.executed[0].kind, "server");
		assert.strictEqual(terminals.executed[0].commandLine, command.line);
		assert.ok(command.line.includes("-d testdb-17.0"));
		assert.strictEqual(server.status.database, "testdb-17.0");
	});

	it("refuses to start without an addons path and reports failure", async () => {
		const { server, terminals, statuses } = await build({ config: {}, params: {} });

		await assert.rejects(() => server.start(), ConfigurationError);
		assert.deepStrictEqual(statuses, []);
		assert.strictEqual(server.status.status, "stopped");
		assert.strictEqual(terminals.executed.length, 0);
	});

	it("interrupts the terminal on stop", async () => {
		const { server, terminals, statuses } = await build();

		await server.start();
		statuses.length = 0;
		server.stop();

		assert.deepStrictEqual(terminals.interrupted, ["server"]);
		assert.deepStrictEqual(statuses, ["stopping", "stopped"]);
	});

	it("reports stopped when the user closes the server terminal", async () => {
		const { server, terminals } = await build();

		await server.start();
		terminals.close("server");

		assert.strictEqual(server.status.status, "stopped");
	});

	it("ignores terminal events from other terminals", async () => {
		const { server, terminals } = await build();

		await server.start();
		terminals.close("tests");
		terminals.endExecution("tests");

		assert.strictEqual(server.status.status, "running");
	});

	it("stops before starting again on restart", async () => {
		const { server, terminals, statuses } = await build();

		await server.start();
		statuses.length = 0;
		await server.restart();

		assert.deepStrictEqual(statuses, ["stopping", "stopped", "starting", "running"]);
		assert.strictEqual(terminals.executed.length, 2);
	});

	it("uses -i when asked to initialize", async () => {
		const { server, terminals, state } = await build();
		await state.patch({
			config: {
				...CONFIGURED_STATE.config,
				cliOptions: { Server: { database: true, init: true } },
			},
			params: { database: "testdb-17.0", init: "sale" },
		});

		await server.start({ runMode: "init" });

		assert.ok(terminals.executed[0].commandLine.includes("-i sale"));
	});
});
