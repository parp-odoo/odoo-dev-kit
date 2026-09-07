import * as assert from "assert";
import * as fs from "fs";
import * as path from "path";

const SRC = path.resolve(__dirname, "../../../src");

const FORBIDDEN: { layer: string; imports: RegExp; why: string }[] = [
	{
		layer: "core",
		imports: /from "(vscode|child_process|fs|path)"/,
		why: "the Odoo domain must stay runnable outside VS Code and free of I/O",
	},
	{
		layer: "features",
		imports: /from "(vscode|child_process|fs)"/,
		why: "feature services talk to the outside world through ports only",
	},
	{
		layer: "shared",
		imports: /from "vscode"/,
		why: "shared types and helpers are used by every layer",
	},
	{
		layer: "infrastructure",
		imports: /from "[^"]*features\//,
		why: "adapters implement ports; they must not depend on the features using them",
	},
];

function sourceFiles(dir: string): string[] {
	if (!fs.existsSync(dir)) {
		return [];
	}
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
		const target = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			return sourceFiles(target);
		}
		return entry.name.endsWith(".ts") ? [target] : [];
	});
}

/**
 * The architecture is only real if it is checked. These are the import rules
 * `docs/ARCHITECTURE.md` describes.
 */
describe("layering", () => {
	for (const rule of FORBIDDEN) {
		it(`${rule.layer}: ${rule.why}`, () => {
			const offenders = sourceFiles(path.join(SRC, rule.layer)).filter(file =>
				rule.imports.test(fs.readFileSync(file, "utf8")),
			);

			assert.deepStrictEqual(
				offenders.map(file => path.relative(SRC, file)),
				[],
			);
		});
	}
});
