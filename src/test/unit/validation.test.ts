import * as assert from "assert";

import { createProject } from "../../core/odoo/project";
import { validateRunConfiguration, validateTestConfiguration } from "../../core/odoo/validation";

describe("configuration validation", () => {
	it("accepts a project with an enabled addons path", () => {
		const project = createProject({
			odooBinPath: "/home/dev/odoo/odoo-bin",
			addonsPaths: [{ id: 1, name: "", path: "/home/dev/odoo/addons", enabled: true }],
		});
		assert.deepStrictEqual(validateRunConfiguration(project), []);
	});

	it("requires an addons path", () => {
		const errors = validateRunConfiguration(createProject({}));
		assert.ok(errors.some(error => error.includes("addon path")));
	});

	it("accepts an --addons-path override instead", () => {
		const errors = validateRunConfiguration(createProject({}), { "addons-path": "/some/addons" });
		assert.deepStrictEqual(errors, []);
	});

	it("flags suspiciously short paths", () => {
		const project = createProject({
			odooBinPath: "/home/dev/odoo/odoo-bin",
			addonsPaths: [{ id: 1, name: "", path: "/a", enabled: true }],
		});
		assert.ok(validateRunConfiguration(project).some(error => error.includes("look invalid")));
	});

	it("lists everything missing before running tests", () => {
		const errors = validateTestConfiguration({
			database: "",
			testTags: "",
			port: "",
			addonsPath: "",
		});
		assert.strictEqual(errors.length, 4);
	});

	it("rejects a non-numeric port", () => {
		const errors = validateTestConfiguration({
			database: "db",
			testTags: ".test",
			port: "abc",
			addonsPath: "/addons",
		});
		assert.deepStrictEqual(errors, ["Test port must be numeric."]);
	});
});
