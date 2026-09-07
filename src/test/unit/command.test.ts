import * as assert from "assert";

import { OdooCommandFactory } from "../../core/odoo/command";
import { createProject } from "../../core/odoo/project";

function project(overrides: Parameters<typeof createProject>[0] = {}) {
	return createProject({
		odooBinPath: "/home/dev/odoo/odoo-bin",
		addonsPaths: [
			{ id: 1, name: "community", path: "/home/dev/odoo/addons", enabled: true },
			{ id: 2, name: "enterprise", path: "/home/dev/enterprise", enabled: true },
		],
		...overrides,
	});
}

const SERVER_OPTIONS = { Server: { database: true, init: true, update: true } };

describe("OdooCommandFactory", () => {
	describe("base parts", () => {
		it("invokes odoo-bin directly when no python environment is set", () => {
			const factory = new OdooCommandFactory(project());
			assert.deepStrictEqual(factory.baseParts(), ["/home/dev/odoo/odoo-bin"]);
		});

		it("sources the activation script when a venv directory is given", () => {
			const factory = new OdooCommandFactory(project({ pythonVenv: "/home/dev/venv" }));
			assert.deepStrictEqual(factory.baseParts(), [
				"source /home/dev/venv/bin/activate && python",
				"/home/dev/odoo/odoo-bin",
			]);
		});

		it("accepts a pasted `source .../activate` line", () => {
			const factory = new OdooCommandFactory(
				project({ pythonVenv: "source /home/dev/venv/bin/activate" }),
			);
			assert.strictEqual(
				factory.baseParts()[0],
				"source /home/dev/venv/bin/activate && python",
			);
		});

		it("quotes paths that contain spaces", () => {
			const factory = new OdooCommandFactory(
				project({ odooBinPath: "/home/my dev/odoo/odoo-bin" }),
			);
			assert.deepStrictEqual(factory.baseParts(), ['"/home/my dev/odoo/odoo-bin"']);
		});

		it("falls back to a bare odoo-bin when nothing is configured", () => {
			const factory = new OdooCommandFactory(createProject({}));
			assert.deepStrictEqual(factory.baseParts(), ["odoo-bin"]);
		});
	});

	describe("run", () => {
		it("builds a full run command with the enabled options", () => {
			const factory = new OdooCommandFactory(project({ pythonVenv: "/home/dev/venv" }));
			const command = factory.run({
				parameters: { database: "testdb-17.0", update: "sale", dev: "xml" },
				enabledCliOptions: { ...SERVER_OPTIONS, Developer: { dev: true } },
			});

			assert.strictEqual(
				command.line,
				"source /home/dev/venv/bin/activate && python /home/dev/odoo/odoo-bin " +
					"-d testdb-17.0 --dev xml -u sale " +
					"--addons-path /home/dev/odoo/addons,/home/dev/enterprise",
			);
		});

		it("uses -i instead of -u in init mode", () => {
			const factory = new OdooCommandFactory(project());
			const command = factory.run({
				parameters: { database: "db", init: "sale", update: "account" },
				enabledCliOptions: SERVER_OPTIONS,
				runMode: "init",
			});

			assert.ok(command.line.includes("-i sale"));
			assert.ok(!command.line.includes("-u account"));
		});

		it("skips boolean flags that are off and values that are empty", () => {
			const factory = new OdooCommandFactory(project());
			const command = factory.run({
				parameters: { database: "", "stop-after-init": false, "with-demo": true },
				enabledCliOptions: {
					Server: { database: true, "stop-after-init": true },
					"Demo Data": { "with-demo": true },
				},
			});

			assert.ok(!command.line.includes(" -d "), "no empty database flag");
			assert.ok(!command.line.includes("--stop-after-init"));
			assert.ok(command.line.includes("--with-demo"));
		});

		it("prefers an explicit --addons-path parameter over the project's list", () => {
			const factory = new OdooCommandFactory(project());
			const command = factory.run({
				parameters: { "addons-path": "/custom/addons" },
				enabledCliOptions: {},
			});

			assert.ok(command.line.endsWith("--addons-path /custom/addons"));
		});

		it("ignores addons paths the user disabled", () => {
			const factory = new OdooCommandFactory(
				project({
					addonsPaths: [
						{ id: 1, name: "community", path: "/a", enabled: true },
						{ id: 2, name: "enterprise", path: "/b", enabled: false },
					],
				}),
			);

			assert.ok(factory.run().line.endsWith("--addons-path /a"));
		});

		it("reports the http port so the caller can free it", () => {
			const factory = new OdooCommandFactory(project());
			const command = factory.run({
				parameters: { "http-port": 8069 },
				enabledCliOptions: { Developer: { "http-port": true } },
			});

			assert.strictEqual(command.port, "8069");
			assert.ok(command.line.includes("-p 8069"));
		});
	});

	describe("test", () => {
		it("builds a test command with tags and port", () => {
			const factory = new OdooCommandFactory(project());
			const command = factory.test({
				database: "testdb-17.0",
				testTags: ".test_thing",
				port: "8021",
			});

			assert.strictEqual(
				command.line,
				"/home/dev/odoo/odoo-bin " +
					"--addons-path /home/dev/odoo/addons,/home/dev/enterprise " +
					"-d testdb-17.0 -p 8021 --test-enable --test-tags .test_thing",
			);
		});
	});

	describe("shell and database", () => {
		it("builds an odoo shell command", () => {
			const command = new OdooCommandFactory(project()).shell({ database: "testdb-17.0" });
			assert.strictEqual(
				command.line,
				"/home/dev/odoo/odoo-bin shell -d testdb-17.0 " +
					"--addons-path /home/dev/odoo/addons,/home/dev/enterprise",
			);
		});

		it("builds a dropdb command, or nothing without a database", () => {
			const factory = new OdooCommandFactory(project());
			assert.strictEqual(factory.dropDatabase("testdb-17.0")?.line, "dropdb testdb-17.0");
			assert.strictEqual(factory.dropDatabase("  "), undefined);
		});

		it("builds a module upgrade as a plain -u run", () => {
			const command = new OdooCommandFactory(project()).upgradeModules({
				database: "testdb-17.0",
				modules: ["sale", "account"],
			});

			assert.ok(command.line.includes("-d testdb-17.0"));
			assert.ok(command.line.includes("-u sale,account"));
			assert.strictEqual(command.description, "Upgrade sale, account");
		});
	});
});
