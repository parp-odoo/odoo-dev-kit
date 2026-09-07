import { Accordion } from "../../components/accordion.js";
import { EVENT, REQUEST } from "../../protocol.js";
import { Input } from "../../components/input.js";
import { createGitControlState, removeHistoryEntry, sortHistoryVersions } from "./state.js";

const { Component, xml, useState, useEffect, onWillDestroy } = owl;

const IMPROVE_ERROR_TIMEOUT = 5000;

/**
 * Git control page.
 *
 * It sends named git requests and renders what the host reports back; the
 * repository work itself lives in `GitService`/`GitClient`.
 */
export class GitControl extends Component {
	static components = { Input, Accordion };
	static props = { bridge: Object, init: Object };

	setup() {
		this.bridge = this.props.bridge;
		this._improveErrorTimer = null;

		this.state = useState({
			...createGitControlState(this.bridge.getState()),
			copilotAvailable: Boolean(this.props.init.copilotAvailable),
		});

		useEffect(
			() => {
				this.bridge.persist({
					gitHistory: this.state.history,
					gitPaths: this.state.gitPaths,
					gitCommitMessage: this.state.commitMessage,
				});
				this.requestCurrentBranch();
			},
			() => [
				JSON.stringify(this.state.history),
				JSON.stringify(this.state.gitPaths),
				this.state.commitMessage,
			],
		);

		const off = this.bridge.onMany({
			[EVENT.STATE_CHANGED]: message => this.applyState(message),
			[EVENT.GIT_BUSY]: message => {
				this.state.loading = Boolean(message.busy);
			},
			[EVENT.GIT_CURRENT_BRANCH]: message => {
				this.state.currentBranch = (message.branch || "").trim();
			},
			[EVENT.AI_AVAILABILITY]: message => {
				this.state.copilotAvailable = Boolean(message.available);
			},
			[EVENT.AI_COMMIT_IMPROVED]: message => {
				this.clearImproveErrorTimer();
				this.state.commitMessage = (message.text || "").trim();
				this.state.improvingCommit = false;
				this.state.improveError = "";
			},
			[EVENT.AI_COMMIT_FAILED]: message => {
				this.state.improvingCommit = false;
				this.state.improveError = (
					message.message || "Failed to improve commit message."
				).trim();
				this.scheduleImproveErrorClear();
			},
		});

		onWillDestroy(() => {
			this.clearImproveErrorTimer();
			off();
		});
	}

	applyState(message) {
		const state = message.state;
		if (!state) {
			return;
		}
		this.bridge.adopt(state);
		if (state.gitHistory) {
			this.state.history = state.gitHistory;
		}
		if (typeof state.gitCommitMessage === "string") {
			this.state.commitMessage = state.gitCommitMessage;
		}
		if (message.clearBranchInput) {
			this.state.branchName = "";
		}
	}

	addGitPath() {
		this.state.gitPaths.push({ id: Date.now(), path: "", base: "", dev: "" });
	}

	removeGitPath(id) {
		this.state.gitPaths = this.state.gitPaths.filter(repo => repo.id !== id);
	}

	updateGitRepo(id, keyName, value) {
		const record = this.state.gitPaths.find(repo => repo.id === id);
		if (record) {
			record[keyName] = value;
		}
	}

	updateCommitMessage(value) {
		this.state.commitMessage = value;
		if (this.state.commitValidation) {
			this.state.commitValidation = "";
		}
	}

	clearImproveErrorTimer() {
		if (this._improveErrorTimer) {
			clearTimeout(this._improveErrorTimer);
			this._improveErrorTimer = null;
		}
	}

	scheduleImproveErrorClear() {
		this.clearImproveErrorTimer();
		this._improveErrorTimer = window.setTimeout(() => {
			this.state.improveError = "";
			this._improveErrorTimer = null;
		}, IMPROVE_ERROR_TIMEOUT);
	}

	requestCurrentBranch() {
		this.bridge.send(REQUEST.GIT_CURRENT_BRANCH);
	}

	forgetBranch(version, branch) {
		removeHistoryEntry(this.state.history, version, branch);
		this.bridge.send(REQUEST.GIT_FORGET_BRANCH, { version, branch });
	}

	gitAction(action, options = {}) {
		const payload = { action, ...options };

		if (action === "newBranch" || (action === "checkout" && !options.branch)) {
			const branch = (this.state.branchName || "").trim();
			if (!branch) {
				this.bridge.notify("warning", "Please enter a branch name.");
				return;
			}
			payload.branch = branch;
		}

		this.bridge.send(REQUEST.GIT_RUN, payload);
	}

	runCommitAction(amend = false) {
		const commitMessage = (this.state.commitMessage || "").trim();
		if (!amend && !commitMessage) {
			this.state.commitValidation = "Commit message is required.";
			this.bridge.notify("warning", "Please enter a commit message.");
			return;
		}

		this.state.commitValidation = "";
		this.gitAction(amend ? "commitAmend" : "commit", {
			commitMessage: commitMessage || undefined,
		});
	}

	improveCommit() {
		const commitMessage = (this.state.commitMessage || "").trim();
		if (!commitMessage) {
			this.bridge.notify("warning", "Please enter a commit message first.");
			return;
		}

		this.clearImproveErrorTimer();
		this.state.improveError = "";
		this.state.improvingCommit = true;
		this.bridge.send(REQUEST.IMPROVE_COMMIT, { text: commitMessage });
	}

	get versions() {
		return sortHistoryVersions(Object.keys(this.state.history));
	}

	get repoCount() {
		return this.state.gitPaths.filter(repo => (repo.path || "").trim()).length;
	}

	static template = xml`
        <div class="git-container">
            <!-- Loading bar -->
            <div t-if="state.loading" class="git-loading-bar">
                <div class="git-loading-progress" />
            </div>
            <div class="main-title">Git Control</div>
            <!-- Checkout input -->
            <div class="section-title">
                <div class="section-title-label">
                    <span>checkout</span>
                    <span t-if="state.currentBranch" class="section-title-meta" t-out="state.currentBranch" />
                </div>
            </div>
            <div style="display: flex; gap: 8px; margin-bottom: 16px;">
                <div style="flex-grow: 1;">
                    <Input type="'text'" value="state.branchName" placeholder="'e.g. 16.0-my-fix'" onChange="(val) => this.state.branchName = val" />
                </div>
                <button class="icon-btn primary-btn" t-att-disabled="state.loading" t-on-click="() => this.gitAction('checkout')" title="Checkout branch">
                    <i class="codicon codicon-check" />
                </button>
            </div>

            <!-- Action buttons — all in one row, short labels -->
            <div class="git-actions-row">
                <button class="git-action-btn" t-att-disabled="state.loading" t-on-click="() => this.gitAction('remoteUpdate')" title="Fetch all remotes">
                    <i class="codicon codicon-sync" /> Fetch
                </button>
                <button class="git-action-btn" t-att-disabled="state.loading" t-on-click="() => this.gitAction('newBranch')" title="Create new branch from current state">
                    <i class="codicon codicon-git-branch" /> Branch
                </button>
                <button class="git-action-btn git-action-danger" t-att-disabled="state.loading" t-on-click="() => this.gitAction('forcePush')" title="Force push to remote">
                    <i class="codicon codicon-cloud-upload" /> Force Push
                </button>
            </div>

            <Accordion title="'Commit Message'">
                <textarea class="commit-msg-input" t-att-disabled="state.loading" t-att-value="state.commitMessage" placeholder="Write commit message..." t-on-input="(ev) => this.updateCommitMessage(ev.target.value)" />
                <div t-if="state.commitValidation" class="field-error" t-out="state.commitValidation" />
                <div class="commit-actions-row">
                    <button class="git-action-btn" t-att-disabled="state.loading" t-on-click="() => this.runCommitAction(false)" title="Commit current diff">
                        <i class="codicon codicon-git-commit" /> Commit
                    </button>
                    <button class="git-action-btn " t-att-disabled="state.loading" t-on-click="() => this.runCommitAction(true)" title="Amend latest commit with current diff">
                        <i class="codicon codicon-edit" /> Amend
                    </button>
                    <button t-if="state.copilotAvailable" class="git-action-btn" t-att-disabled="state.loading || state.improvingCommit" t-on-click="improveCommit" title="Improve commit message">
                        <i class="codicon codicon-sparkle" />
                        <t t-if="state.improvingCommit">Improving…</t>
                        <t t-else="">Improve</t>
                    </button>
                </div>
                <div t-if="state.improveError" class="field-error" t-out="state.improveError" />
            </Accordion>

            <!-- Checkout history -->
            <t t-if="versions.length">
                <div class="section-title">Checkout History</div>
                <div class="accordion-group">
                    <Accordion t-foreach="versions" t-as="version" t-key="version" title="version" info="' (' + state.history[version].length + ')'">
                        <div class="history-list">
                            <div t-foreach="state.history[version]" t-as="branch" t-key="branch" class="history-item">
                                <span class="branch-name" t-out="branch" />
                                <div class="history-actions">
                                    <button class="icon-btn" t-att-disabled="state.loading" t-on-click="() => this.gitAction('checkout', {branch})" title="Checkout">
                                        <i class="codicon codicon-check" />
                                    </button>
                                    <button class="icon-btn danger-btn" t-on-click="() => this.forgetBranch(version, branch)" title="Remove from history">
                                        <i class="codicon codicon-trash" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </Accordion>
                </div>
            </t>

            <!-- Git Repositories config (accordion, at the bottom) -->
            <div style="margin-top: 20px;">
                <Accordion title="'Git Repositories'" info="' (' + repoCount + ')'">
                    <div class="addons-list" style="padding-top: 8px;">
                        <t t-foreach="state.gitPaths" t-as="gitPath" t-key="gitPath.id">
                            <div class="addon-row" style="grid-template-columns: 1fr auto;">
                                <Input type="'text'" value="gitPath.path" placeholder="'/absolute/path/to/repo'" onChange="(val) => this.updateGitRepo(gitPath.id, 'path', val)" />
                                <button class="delete-btn" title="Remove" t-on-click="() => this.removeGitPath(gitPath.id)">
                                    <i class="codicon codicon-trash" />
                                </button>
                            </div>
                            <div class="repo-remote">
                                Remote
                                <Input type="'text'" value="gitPath.base" placeholder="'base remote (odoo)'" onChange="(val) => this.updateGitRepo(gitPath.id, 'base', val)" />
                                <Input type="'text'" value="gitPath.dev" placeholder="'dev remote (odoo-dev)'" onChange="(val) => this.updateGitRepo(gitPath.id, 'dev', val)" />
                            </div>
                        </t>
                        <button class="add-btn" style="margin-top: 6px;" t-on-click="addGitPath" title="Add repo path">
                            <i class="codicon codicon-add" /> Add Path
                        </button>
                    </div>
                </Accordion>
            </div>
        </div>
    `;
}
