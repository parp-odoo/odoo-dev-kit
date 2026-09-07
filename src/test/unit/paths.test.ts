import * as assert from "assert";

import {
	normalizePath,
	resolveActivationScriptPath,
	resolveOdooRootFromBinPath,
	resolvePythonExecutablePath,
} from "../../core/odoo/paths";

describe("python environment paths", () => {
	it("derives the python executable from a venv directory", () => {
		assert.strictEqual(resolvePythonExecutablePath("/home/dev/venv"), "/home/dev/venv/bin/python");
	});

	it("keeps an executable that is already a python binary", () => {
		assert.strictEqual(
			resolvePythonExecutablePath("/home/dev/venv/bin/python3.12"),
			"/home/dev/venv/bin/python3.12",
		);
	});

	it("understands an activation script", () => {
		assert.strictEqual(
			resolvePythonExecutablePath("/home/dev/venv/bin/activate"),
			"/home/dev/venv/bin/python",
		);
	});

	it("derives the activation script from any of the accepted forms", () => {
		const expected = "/home/dev/venv/bin/activate";
		assert.strictEqual(resolveActivationScriptPath("/home/dev/venv"), expected);
		assert.strictEqual(resolveActivationScriptPath("/home/dev/venv/bin/python"), expected);
		assert.strictEqual(resolveActivationScriptPath("source /home/dev/venv/bin/activate"), expected);
		assert.strictEqual(resolveActivationScriptPath('"/home/dev/venv/"'), expected);
	});

	it("returns nothing for empty input", () => {
		assert.strictEqual(resolvePythonExecutablePath(""), "");
		assert.strictEqual(resolveActivationScriptPath("   "), "");
	});

	it("uses windows separators when the input uses them", () => {
		assert.strictEqual(
			resolvePythonExecutablePath("C:\\dev\\venv"),
			"C:\\dev\\venv\\bin\\python",
		);
	});

	it("normalizes paths for comparison", () => {
		assert.strictEqual(normalizePath('"/home/dev/odoo/"'), "/home/dev/odoo");
		assert.strictEqual(normalizePath("C:\\dev\\odoo\\"), "C:/dev/odoo");
	});

	it("finds the odoo root from an odoo-bin path", () => {
		assert.strictEqual(resolveOdooRootFromBinPath("/home/dev/odoo/odoo-bin"), "/home/dev/odoo");
		assert.strictEqual(resolveOdooRootFromBinPath("odoo-bin"), "");
		assert.strictEqual(resolveOdooRootFromBinPath(""), "");
	});
});
