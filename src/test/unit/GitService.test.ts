import * as assert from "assert";

import { FakeNotifier, FakeProcessRunner, FakeStateStore, silentLogger } from "./fakes";
import { GitClient } from "../../features/git/GitClient";
import { GitService } from "../../features/git/GitService";
import { PersistedState } from "../../shared/types";
import { WorkspaceStateService } from "../../features/state/WorkspaceStateService";

function build(initial: PersistedState, processes = new FakeProcessRunner()) {
	const state = new WorkspaceStateService(new FakeStateStore(initial));
	const notifier = new FakeNotifier();
	const git = new GitService(new GitClient(processes), state, notifier, silentLogger);
	return { git, state, notifier, processes };
}

const WITH_REPO: PersistedState = {
	gitPaths: [{ id: 1, path: "/home/dev/odoo", base: "odoo", dev: "odoo-dev" }],
};

describe("GitService", () => {
	it("warns instead of acting when no repository is configured", async () => {
		const { git, notifier } = build({ gitPaths: [{ id: 1, path: "  ", base: "", dev: "" }] });

		const result = await git.run({ action: "commit", commitMessage: "x" });

		assert.strictEqual(result.ok, false);
		assert.ok(notifier.of("warning")[0].includes("No repositories configured"));
	});

	it("requires a commit message", async () => {
		const { git, notifier } = build(WITH_REPO);

		const result = await git.run({ action: "commit" });

		assert.strictEqual(result.ok, false);
		assert.deepStrictEqual(notifier.of("warning"), ["Commit message is required."]);
	});

	it("publishes busy state around an operation", async () => {
		const { git } = build(WITH_REPO);
		const busy: boolean[] = [];
		git.onDidChangeBusy(value => busy.push(value));

		await git.run({ action: "remoteUpdate" });

		assert.deepStrictEqual(busy, [true, false]);
	});

	it("records a checked out branch in the history", async () => {
		const processes = new FakeProcessRunner()
			.respondTo("git remote", { stdout: "odoo\n" })
			.respondTo("git ls-remote", { stdout: "abc refs/heads/x" });
		const { git, state } = build(WITH_REPO, processes);

		await git.run({ action: "checkout", branch: "17.0-my-fix" });

		assert.deepStrictEqual(state.get().gitHistory, { "17.0": ["17.0-my-fix"] });
	});

	it("warns when nothing had changes to branch off", async () => {
		const processes = new FakeProcessRunner()
			.respondTo("git diff --shortstat", { stdout: "" })
			.respondTo("git log", { stdout: "" });
		const { git, notifier } = build(WITH_REPO, processes);

		const result = await git.run({ action: "newBranch", branch: "17.0-my-fix" });

		assert.strictEqual(result.ok, false);
		assert.ok(notifier.of("warning").some(message => message.includes("No repositories had changes")));
	});

	it("forgets a branch and drops the version once it is empty", async () => {
		const { git, state } = build({
			...WITH_REPO,
			gitHistory: { "17.0": ["17.0-a", "17.0-b"] },
		});

		await git.forgetBranch("17.0", "17.0-a");
		assert.deepStrictEqual(state.get().gitHistory, { "17.0": ["17.0-b"] });

		await git.forgetBranch("17.0", "17.0-b");
		assert.deepStrictEqual(state.get().gitHistory, {});
	});

	it("surfaces a failure as an error notification", async () => {
		const processes = new FakeProcessRunner().respondWith({ exitCode: 1, stderr: "boom" });
		const { git, notifier } = build(WITH_REPO, processes);

		const result = await git.run({ action: "remoteUpdate" });

		assert.strictEqual(result.ok, false);
		assert.ok(notifier.of("error")[0].includes("boom"));
	});
});
