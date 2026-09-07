import { GitRepositoryConfig, PersistedState } from "../../shared/types";
import { Emitter } from "../../shared/events";
import { GitClient } from "./GitClient";
import { Logger, Notifier } from "../../core/ports";
import { WorkspaceStateService } from "../state/WorkspaceStateService";
import { getVersionFromBranch } from "../../core/odoo/version";
import { toErrorMessage } from "../../shared/errors";
import { trimmed } from "../../shared/utils/text";

export type GitAction =
	| "checkout"
	| "remoteUpdate"
	| "newBranch"
	| "push"
	| "forcePush"
	| "commit"
	| "commitAmend";

export interface GitActionRequest {
	readonly action: GitAction;
	readonly branch?: string;
	readonly commitMessage?: string;
}

export interface GitActionResult {
	readonly action: GitAction;
	readonly ok: boolean;
	readonly message: string;
}

/** Shown when every repository reported "nothing to do". */
const NOTHING_TO_DO: Partial<Record<GitAction, string>> = {
	newBranch: "No repositories had changes to create a new branch",
	commit: "No changes detected in configured repositories. Nothing to commit.",
	commitAmend: "No changes detected in configured repositories. Nothing to amend.",
};

/**
 * Runs a git action across every configured Odoo repository.
 *
 * The old service read the sidebar's memento blob with `any` and posted webview
 * messages itself. It now reads typed state and reports through events and
 * return values; the webview controller decides what to render.
 */
export class GitService {
	private readonly busyEmitter = new Emitter<boolean>();
	private readonly historyEmitter = new Emitter<PersistedState>();

	/** Fires `true` when a multi-repository operation starts, `false` when it ends. */
	readonly onDidChangeBusy = this.busyEmitter.event;
	/** Fires when the checkout history changed and the sidebar must re-render. */
	readonly onDidChangeHistory = this.historyEmitter.event;

	constructor(
		private readonly client: GitClient,
		private readonly state: WorkspaceStateService,
		private readonly notifier: Notifier,
		private readonly logger: Logger,
	) {}

	/** Repositories the user configured, filtered down to usable entries. */
	repositories(): GitRepositoryConfig[] {
		return (this.state.get().gitPaths ?? []).filter(repo => trimmed(repo?.path) !== "");
	}

	/** Branch of the first configured repository, or `""`. */
	async currentBranch(): Promise<string> {
		const [repo] = this.repositories();
		if (!repo) {
			return "";
		}
		try {
			return await this.client.currentBranch(repo.path);
		} catch (error) {
			this.logger.warn("Could not resolve current branch", error);
			return "";
		}
	}

	async run(request: GitActionRequest): Promise<GitActionResult> {
		const repos = this.repositories();
		const branch = trimmed(request.branch);
		const commitMessage = trimmed(request.commitMessage);

		const rejection = this.validate(request, repos, branch, commitMessage);
		if (rejection) {
			this.notifier.warn(rejection);
			return { action: request.action, ok: false, message: rejection };
		}

		this.busyEmitter.fire(true);
		this.notifier.info(`Starting Git ${request.action}...`);

		try {
			const results = await Promise.all(
				repos.map(repo => this.runOne(repo, request, branch, commitMessage)),
			);

			const nothingToDo = NOTHING_TO_DO[request.action];
			if (nothingToDo && results.every(result => result === false)) {
				this.notifier.warn(nothingToDo);
				return { action: request.action, ok: false, message: nothingToDo };
			}

			if (request.action === "checkout" || request.action === "newBranch") {
				await this.recordBranch(branch);
			}

			const message = `Git ${request.action} completed successfully.`;
			this.notifier.info(message);
			return { action: request.action, ok: true, message };
		} catch (error) {
			const message = toErrorMessage(error, "Git operation failed");
			this.logger.error(`Git ${request.action} failed`, error);
			this.notifier.error(message);
			return { action: request.action, ok: false, message };
		} finally {
			this.busyEmitter.fire(false);
		}
	}

	/** Drops one branch from the checkout history. */
	async forgetBranch(version: string, branch: string): Promise<void> {
		const state = this.state.get();
		const history = { ...(state.gitHistory ?? {}) };
		if (!history[version]) {
			return;
		}

		const remaining = history[version].filter(name => name !== branch);
		if (remaining.length) {
			history[version] = remaining;
		} else {
			delete history[version];
		}

		await this.state.patch({ gitHistory: history });
		this.historyEmitter.fire(this.state.get());
	}

	dispose(): void {
		this.busyEmitter.dispose();
		this.historyEmitter.dispose();
	}

	private validate(
		request: GitActionRequest,
		repos: GitRepositoryConfig[],
		branch: string,
		commitMessage: string,
	): string | undefined {
		if (!repos.length) {
			return "No repositories configured. Please configure Odoo bin path or addons paths.";
		}
		if (request.action === "commit" && !commitMessage) {
			return "Commit message is required.";
		}
		if ((request.action === "checkout" || request.action === "newBranch") && !branch) {
			return "Branch name is required.";
		}
		return undefined;
	}

	private async runOne(
		repo: GitRepositoryConfig,
		request: GitActionRequest,
		branch: string,
		commitMessage: string,
	): Promise<boolean> {
		switch (request.action) {
			case "checkout":
				return this.client.checkout(repo, branch);
			case "remoteUpdate":
				return this.client.fetchAll(repo);
			case "newBranch": {
				const created = await this.client.createBranch(repo, branch);
				if (created) {
					this.notifier.info(`Branch "${branch}" created in ${repo.path}!`);
				}
				return created;
			}
			case "push":
				return this.client.push(repo, false);
			case "forcePush":
				return this.client.push(repo, true);
			case "commit":
				return this.client.commit(repo, commitMessage);
			case "commitAmend":
				return this.client.amend(repo, commitMessage);
		}
	}

	private async recordBranch(branch: string): Promise<void> {
		if (!branch) {
			return;
		}

		const state = this.state.get();
		const history = { ...(state.gitHistory ?? {}) };
		const version = getVersionFromBranch(branch);
		const branches = history[version] ?? [];

		if (!branches.includes(branch)) {
			history[version] = [...branches, branch];
		} else {
			history[version] = branches;
		}

		await this.state.patch({ gitHistory: history });
		this.historyEmitter.fire(this.state.get());
	}
}
