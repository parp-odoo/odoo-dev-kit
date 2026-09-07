import * as assert from "assert";

import {
	DEFAULT_ENABLED_CLI_OPTIONS,
	ODOO_CLI_OPTIONS,
	findCliOption,
	listEnabledOptions,
	mergeEnabledCliOptions,
} from "../../core/odoo/cliOptions";

describe("CLI option catalog", () => {
	it("exposes the groups the sidebar renders", () => {
		const groups = ODOO_CLI_OPTIONS.map(group => group.groupName);
		assert.deepStrictEqual(groups, [
			"Server",
			"Developer",
			"Database",
			"Demo Data",
			"HTTP",
			"Multiprocessing",
		]);
	});

	it("keeps defaults enabled while preserving user choices", () => {
		const merged = mergeEnabledCliOptions({ Server: { database: false }, Custom: { x: true } });

		assert.strictEqual(merged.Server.database, false, "explicit user choice wins");
		assert.strictEqual(merged.Server.init, true, "untouched defaults survive");
		assert.strictEqual(merged.Custom.x, true, "unknown groups are preserved");
	});

	it("does not mutate the defaults", () => {
		const merged = mergeEnabledCliOptions({ Developer: { dev: false } });
		merged.Developer.dev = true;
		assert.strictEqual(DEFAULT_ENABLED_CLI_OPTIONS.Developer.dev, true);
	});

	it("flattens enabled options in catalog order", () => {
		const enabled = listEnabledOptions({
			"Demo Data": { "with-demo": true },
			Server: { database: true },
		});

		assert.deepStrictEqual(
			enabled.map(option => option.name),
			["database", "with-demo"],
		);
	});

	it("looks options up by name", () => {
		assert.strictEqual(findCliOption("http-port")?.key, "-p");
		assert.strictEqual(findCliOption("nope"), undefined);
	});
});
