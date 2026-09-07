import * as assert from "assert";

import { getDatabaseNameForBranch, getVersionFromBranch } from "../../core/odoo/version";

describe("branch versions", () => {
	it("recognizes master and its derivatives", () => {
		assert.strictEqual(getVersionFromBranch("master"), "master");
		assert.strictEqual(getVersionFromBranch("master-my-fix-abc"), "master");
	});

	it("recognizes saas branches", () => {
		assert.strictEqual(getVersionFromBranch("saas-17.4-my-fix-abc"), "saas-17.4");
	});

	it("recognizes stable branches", () => {
		assert.strictEqual(getVersionFromBranch("17.0-my-fix-abc"), "17.0");
		assert.strictEqual(getVersionFromBranch("17.0"), "17.0");
	});

	it("falls back to the branch name when there is no version", () => {
		assert.strictEqual(getVersionFromBranch("experiment"), "experiment");
	});

	it("derives the conventional database name", () => {
		assert.strictEqual(getDatabaseNameForBranch("saas-17.4-fix"), "testdb-saas-17.4");
	});
});
