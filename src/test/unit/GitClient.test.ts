import * as assert from "assert";

import { FakeProcessRunner } from "./fakes";
import { GitClient } from "../../features/git/GitClient";
import { GitOperationError } from "../../shared/errors";

const REPO = { path: "/home/dev/odoo", base: "odoo", dev: "odoo-dev" };

describe("GitClient", () => {
	it("reads the current branch", async () => {
		const processes = new FakeProcessRunner().respondTo("git rev-parse", {
			stdout: "17.0-my-fix\n",
		});

		assert.strictEqual(await new GitClient(processes).currentBranch(REPO.path), "17.0-my-fix");
	});

	it("checks out the branch when a remote has it", async () => {
		const processes = new FakeProcessRunner()
			.respondTo("git remote", { stdout: "odoo\nodoo-dev\n" })
			.respondTo("git ls-remote --heads odoo 17.0", { stdout: "abc refs/heads/17.0" })
			.respondTo("git ls-remote --heads odoo 17.0-my-fix", { stdout: "def refs/heads/17.0-my-fix" });

		assert.strictEqual(await new GitClient(processes).checkout(REPO, "17.0-my-fix"), true);

		const checkout = processes.calls.find(call => call.args[0] === "checkout");
		assert.deepStrictEqual(checkout?.args, ["checkout", "17.0-my-fix"]);
		assert.ok(processes.calls.some(call => call.args.join(" ") === "rebase odoo/17.0"));
	});

	it("falls back to the version branch when the branch is unknown", async () => {
		const processes = new FakeProcessRunner()
			.respondTo("git remote", { stdout: "odoo\n" })
			.respondTo("git ls-remote --heads odoo 17.0-my-fix", { stdout: "" })
			.respondTo("git ls-remote --heads odoo 17.0", { stdout: "abc refs/heads/17.0" });

		await new GitClient(processes).checkout(REPO, "17.0-my-fix");

		const checkout = processes.calls.find(call => call.args[0] === "checkout");
		assert.deepStrictEqual(checkout?.args, ["checkout", "17.0"]);
	});

	it("does nothing when no remote has the version", async () => {
		const processes = new FakeProcessRunner()
			.respondTo("git remote", { stdout: "odoo\n" })
			.respondTo("git ls-remote", { stdout: "" });

		assert.strictEqual(await new GitClient(processes).checkout(REPO, "17.0-my-fix"), false);
		assert.ok(!processes.calls.some(call => call.args[0] === "checkout"));
	});

	it("skips a commit when the working tree is clean", async () => {
		const processes = new FakeProcessRunner().respondTo("git status --porcelain", { stdout: "" });

		assert.strictEqual(await new GitClient(processes).commit(REPO, "[FIX] sale: thing"), false);
		assert.ok(!processes.calls.some(call => call.args[0] === "commit"));
	});

	it("stages and commits when there are changes", async () => {
		const processes = new FakeProcessRunner().respondTo("git status --porcelain", {
			stdout: " M sale/models/sale.py\n",
		});

		assert.strictEqual(await new GitClient(processes).commit(REPO, "[FIX] sale: thing"), true);
		assert.ok(processes.calls.some(call => call.args.join(" ") === "add -A"));
		assert.deepStrictEqual(
			processes.calls.find(call => call.args[0] === "commit")?.args,
			["commit", "-m", "[FIX] sale: thing"],
		);
	});

	it("amends with --no-edit when no message is given", async () => {
		const processes = new FakeProcessRunner().respondTo("git status --porcelain", {
			stdout: " M a.py\n",
		});

		await new GitClient(processes).amend(REPO);

		assert.deepStrictEqual(
			processes.calls.find(call => call.args[0] === "commit")?.args,
			["commit", "--amend", "--no-edit"],
		);
	});

	it("pulls with rebase when already on the version branch", async () => {
		const processes = new FakeProcessRunner().respondTo("git rev-parse", { stdout: "17.0\n" });

		await new GitClient(processes).push(REPO);

		assert.deepStrictEqual(
			processes.calls.find(call => call.args[0] === "pull")?.args,
			["pull", "odoo", "17.0", "--rebase"],
		);
	});

	it("force pushes to the dev remote", async () => {
		const processes = new FakeProcessRunner().respondTo("git rev-parse", {
			stdout: "17.0-my-fix\n",
		});

		await new GitClient(processes).push(REPO, true);

		assert.deepStrictEqual(
			processes.calls.find(call => call.args[0] === "push")?.args,
			["push", "odoo-dev", "17.0-my-fix", "-f"],
		);
	});

	it("reports which repository failed", async () => {
		const processes = new FakeProcessRunner().respondWith({
			exitCode: 1,
			stderr: "fatal: not a git repository",
		});

		await assert.rejects(
			() => new GitClient(processes).currentBranch(REPO.path),
			(error: unknown) =>
				error instanceof GitOperationError &&
				error.repositoryPath === REPO.path &&
				error.message.includes("not a git repository"),
		);
	});
});
