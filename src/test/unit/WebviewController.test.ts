import * as assert from "assert";

import {
	FakeFileSystem,
	FakeLanguageModel,
	FakeNotifier,
	FakePortInspector,
	FakeProcessRunner,
	FakeSettings,
	FakeStateStore,
	FakeTerminalRunner,
	FakeWorkspace,
	silentLogger,
} from "./fakes";
import { CommitAssistantService } from "../../features/ai/CommitAssistantService";
import { DatabaseService } from "../../features/database/DatabaseService";
import { GitClient } from "../../features/git/GitClient";
import { GitService } from "../../features/git/GitService";
import { ModuleService } from "../../features/module/ModuleService";
import { PersistedState } from "../../shared/types";
import { ProjectService } from "../../features/project/ProjectService";
import { ServerService } from "../../features/server/ServerService";
import { Services } from "../../app/Services";
import { ShellService } from "../../features/shell/ShellService";
import { TestService } from "../../features/tests/TestService";
import { WebviewController } from "../../webview/WebviewController";
import { WebviewEvent } from "../../webview/protocol";
import { WorkspaceStateService } from "../../features/state/WorkspaceStateService";

const CONFIGURED: PersistedState = {
	config: {
		odooBinPath: "/home/dev/odoo/odoo-bin",
		addons: [{ id: 1, name: "community", path: "/home/dev/odoo/addons", enabled: true }],
		cliOptions: { Server: { database: true } },
	},
	params: { database: "testdb-17.0" },
};

async function build(
	initial: PersistedState = {},
	processes = new FakeProcessRunner().respondWith({ exitCode: 1 }),
) {
	const terminals = new FakeTerminalRunner();
	const notifier = new FakeNotifier();
	const languageModel = new FakeLanguageModel();

	const state = new WorkspaceStateService(new FakeStateStore(initial));
	const project = new ProjectService(
		state,
		new FakeSettings(),
		new FakeWorkspace(),
		new FakeFileSystem(),
		new GitClient(processes),
	);
	await project.refresh();

	const server = new ServerService(project, state, terminals, new FakePortInspector());
	const services: Services = {
		state,
		project,
		server,
		database: new DatabaseService(project, server, processes, notifier),
		modules: new ModuleService(project, server),
		tests: new TestService(project, server, state, terminals, new FakePortInspector()),
		shell: new ShellService(project, server, terminals),
		git: new GitService(new GitClient(processes), state, notifier, silentLogger),
		ai: new CommitAssistantService(languageModel),
		notifier,
		logger: silentLogger,
	};

	const posted: WebviewEvent[] = [];
	const controller = new WebviewController(services, {
		postMessage: (message: WebviewEvent) => {
			posted.push(message);
			return Promise.resolve(true);
		},
	});

	return { controller, posted, services, terminals, notifier, state, languageModel };
}

function eventsOfType<T extends WebviewEvent["type"]>(posted: WebviewEvent[], type: T) {
	return posted.filter(event => event.type === type);
}

describe("WebviewController", () => {
	it("answers the ready handshake with the full init payload", async () => {
		const { controller, posted } = await build(CONFIGURED);

		await controller.handle({ type: "webview.ready" });

		const [init] = eventsOfType(posted, "app.init");
		assert.ok(init && init.type === "app.init");
		assert.ok(init.cliOptions.length > 0, "ships the CLI option catalog");
		assert.ok(init.defaultCliOptions.Server.database, "ships the defaults");
		assert.strictEqual(init.server.status, "stopped");
		assert.strictEqual(init.state.params?.database, "testdb-17.0");
		assert.strictEqual(init.project.runnable, true);
	});

	it("ignores messages that are not part of the protocol", async () => {
		const { controller, posted, terminals } = await build(CONFIGURED);

		await controller.handle({ command: "runCommand", text: "rm -rf /" });
		await controller.handle({ type: "server.explode" });

		assert.deepStrictEqual(posted, []);
		assert.deepStrictEqual(terminals.executed, []);
	});

	it("persists state before acting on the request that follows it", async () => {
		const { controller, terminals } = await build(CONFIGURED);

		// Both are dispatched without awaiting, exactly as the webview sends them.
		const persisted = controller.handle({
			type: "state.persist",
			state: { ...CONFIGURED, params: { database: "other-db" } },
		});
		const started = controller.handle({ type: "server.start" });
		await Promise.all([persisted, started]);

		assert.strictEqual(terminals.executed.length, 1);
		assert.ok(terminals.executed[0].commandLine.includes("-d other-db"));
	});

	it("forwards server status changes to the sidebar", async () => {
		const { controller, posted } = await build(CONFIGURED);

		await controller.handle({ type: "server.start" });
		await controller.handle({ type: "server.stop" });

		assert.deepStrictEqual(
			eventsOfType(posted, "server.statusChanged").map(event =>
				event.type === "server.statusChanged" ? event.server.status : "",
			),
			["starting", "running", "stopping", "stopped"],
		);
	});

	it("reports a misconfiguration as a warning rather than an error", async () => {
		const { controller, notifier } = await build({});

		await controller.handle({ type: "server.start" });

		assert.strictEqual(notifier.of("error").length, 0);
		assert.ok(notifier.of("warning")[0].includes("Cannot run server"));
	});

	it("answers a database name request with an error the sidebar can show", async () => {
		const { controller, posted } = await build(CONFIGURED);

		await controller.handle({ type: "database.resolveName", requestId: 7, path: "/nope" });

		const [resolved] = eventsOfType(posted, "database.nameResolved");
		assert.ok(resolved && resolved.type === "database.nameResolved");
		assert.strictEqual(resolved.requestId, 7);
		assert.ok(resolved.error);
	});

	it("resolves the conventional database name from a branch", async () => {
		const { controller, posted } = await build(
			CONFIGURED,
			new FakeProcessRunner().respondTo("git", { stdout: "saas-17.4-fix\n" }),
		);

		await controller.handle({ type: "database.resolveName", requestId: 1, path: "/repo" });

		const [resolved] = eventsOfType(posted, "database.nameResolved");
		assert.ok(resolved && resolved.type === "database.nameResolved");
		assert.strictEqual(resolved.dbName, "testdb-saas-17.4");
		assert.strictEqual(resolved.version, "saas-17.4");
	});

	it("relays commit assistance results and failures", async () => {
		const { controller, posted, languageModel } = await build(CONFIGURED);

		await controller.handle({ type: "ai.improveCommit", text: "fix stuff" });
		languageModel.failure = new Error("Copilot is offline.");
		await controller.handle({ type: "ai.improveCommit", text: "fix stuff" });

		assert.strictEqual(eventsOfType(posted, "ai.commitImproved").length, 1);
		const [failed] = eventsOfType(posted, "ai.commitFailed");
		assert.ok(failed && failed.type === "ai.commitFailed");
		assert.strictEqual(failed.message, "Copilot is offline.");
	});

	it("passes plain notifications through", async () => {
		const { controller, notifier } = await build(CONFIGURED);

		await controller.handle({ type: "ui.notify", level: "warning", message: "Careful" });

		assert.deepStrictEqual(notifier.of("warning"), ["Careful"]);
	});
});
