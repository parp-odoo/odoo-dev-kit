import { GitOperationError } from "../../shared/errors";
import { GitRepositoryConfig } from "../../shared/types";
import { ProcessRunner } from "../../core/ports";
import { getVersionFromBranch } from "../../core/odoo/version";

/**
 * Git plumbing for one repository at a time.
 *
 * All process execution goes through the {@link ProcessRunner} port, so the
 * whole class can be exercised with a fake runner in tests.
 */
export class GitClient {
	constructor(private readonly processes: ProcessRunner) {}

	async currentBranch(repositoryPath: string): Promise<string> {
		const { stdout } = await this.git(repositoryPath, ["rev-parse", "--abbrev-ref", "HEAD"]);
		return stdout.trim();
	}

	/** Remote names configured for the repository, e.g. `["odoo", "odoo-dev"]`. */
	async remotes(repositoryPath: string): Promise<string[]> {
		const result = await this.processes.run("git", ["remote"], { cwd: repositoryPath });
		if (result.exitCode !== 0) {
			return [];
		}
		return result.stdout
			.split("\n")
			.map(remote => remote.trim())
			.filter(Boolean);
	}

	/** First remote that has the branch, or `undefined`. */
	async findRemoteWithBranch(
		repositoryPath: string,
		branch: string,
	): Promise<string | undefined> {
		for (const remote of await this.remotes(repositoryPath)) {
			const result = await this.processes.run("git", ["ls-remote", "--heads", remote, branch], {
				cwd: repositoryPath,
			});
			if (result.exitCode === 0 && result.stdout.trim()) {
				return remote;
			}
		}
		return undefined;
	}

	/**
	 * Checks out `branch` when a remote has it, otherwise falls back to the
	 * version branch it targets, then rebases on the base remote.
	 */
	async checkout(repo: GitRepositoryConfig, branch: string): Promise<boolean> {
		const version = getVersionFromBranch(branch);
		const hasVersion = await this.findRemoteWithBranch(repo.path, version);
		if (!hasVersion) {
			return false;
		}

		const hasBranch = await this.findRemoteWithBranch(repo.path, branch);
		const target = hasBranch ? branch : version;

		await this.git(repo.path, ["fetch", repo.base, version]);
		await this.git(repo.path, ["checkout", target]);
		await this.git(repo.path, ["rebase", `${repo.base}/${version}`]);
		return true;
	}

	async fetchAll(repo: GitRepositoryConfig): Promise<boolean> {
		await this.git(repo.path, ["fetch", "--all"]);
		return true;
	}

	/** Creates a branch, but only where there is work to carry over. */
	async createBranch(repo: GitRepositoryConfig, branch: string): Promise<boolean> {
		if (!(await this.hasUnpushedWork(repo.path))) {
			return false;
		}
		await this.git(repo.path, ["checkout", "-b", branch]);
		return true;
	}

	/** Pushes the current branch to the dev remote, rebasing on base first. */
	async push(repo: GitRepositoryConfig, force = false): Promise<boolean> {
		const branch = await this.currentBranch(repo.path);
		const version = getVersionFromBranch(branch);

		if (branch === version) {
			await this.git(repo.path, ["pull", repo.base, version, "--rebase"]);
			return true;
		}

		await this.git(repo.path, ["rebase", `${repo.base}/${version}`]);
		const args = ["push", repo.dev, branch];
		if (force) {
			args.push("-f");
		}
		await this.git(repo.path, args);
		return true;
	}

	async commit(repo: GitRepositoryConfig, message: string): Promise<boolean> {
		if (!message.trim()) {
			throw new GitOperationError(repo.path, "Commit message is required.");
		}
		if (!(await this.hasWorkingTreeChanges(repo.path))) {
			return false;
		}
		await this.git(repo.path, ["add", "-A"]);
		await this.git(repo.path, ["commit", "-m", message.trim()]);
		return true;
	}

	async amend(repo: GitRepositoryConfig, message?: string): Promise<boolean> {
		const text = (message ?? "").trim();
		const hasChanges = await this.hasWorkingTreeChanges(repo.path);
		if (!hasChanges && !text) {
			return false;
		}
		if (hasChanges) {
			await this.git(repo.path, ["add", "-A"]);
		}
		const args = ["commit", "--amend"];
		args.push(...(text ? ["-m", text] : ["--no-edit"]));
		await this.git(repo.path, args);
		return true;
	}

	async hasWorkingTreeChanges(repositoryPath: string): Promise<boolean> {
		const result = await this.processes.run("git", ["status", "--porcelain"], {
			cwd: repositoryPath,
		});
		return result.exitCode === 0 && result.stdout.trim().length > 0;
	}

	/** Uncommitted changes, or commits not yet on the upstream branch. */
	async hasUnpushedWork(repositoryPath: string): Promise<boolean> {
		const diff = await this.processes.run("git", ["diff", "--shortstat"], {
			cwd: repositoryPath,
		});
		if (diff.exitCode === 0 && diff.stdout.trim()) {
			return true;
		}
		const log = await this.processes.run("git", ["log", "@{u}..HEAD", "--oneline"], {
			cwd: repositoryPath,
		});
		// A missing upstream is not an error here, just "nothing to compare".
		return log.exitCode === 0 && log.stdout.trim().length > 0;
	}

	private async git(repositoryPath: string, args: string[]) {
		const result = await this.processes.run("git", args, { cwd: repositoryPath });
		if (result.exitCode !== 0) {
			throw new GitOperationError(
				repositoryPath,
				`git ${args[0]} failed in ${repositoryPath}: ${result.stderr.trim() || "unknown error"}`,
			);
		}
		return result;
	}
}
