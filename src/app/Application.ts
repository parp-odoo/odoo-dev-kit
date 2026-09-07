import * as vscode from "vscode";

import { CommitAssistantService } from "../features/ai/CommitAssistantService";
import { CopilotLanguageModel } from "../infrastructure/vscode/CopilotLanguageModel";
import { DatabaseService } from "../features/database/DatabaseService";
import { Disposable, disposeAll } from "../shared/events";
import { EMPTY_PERSISTED_STATE, PersistedState } from "../shared/types";
import { GitClient } from "../features/git/GitClient";
import { GitService } from "../features/git/GitService";
import { ModuleService } from "../features/module/ModuleService";
import { NodeFileSystem } from "../infrastructure/filesystem/NodeFileSystem";
import { NodeProcessRunner } from "../infrastructure/process/NodeProcessRunner";
import { ProjectService } from "../features/project/ProjectService";
import { ServerService } from "../features/server/ServerService";
import { Services } from "./Services";
import { ShellService } from "../features/shell/ShellService";
import { SystemPortInspector } from "../infrastructure/process/SystemPortInspector";
import { TerminalRunner } from "../core/ports";
import { TestService } from "../features/tests/TestService";
import { VscodeLogger } from "../infrastructure/vscode/VscodeLogger";
import { VscodeNotifier } from "../infrastructure/vscode/VscodeNotifier";
import { VscodeSettings } from "../infrastructure/vscode/VscodeSettings";
import { VscodeStateStore } from "../infrastructure/vscode/VscodeStateStore";
import { VscodeTerminalRunner } from "../infrastructure/terminal/VscodeTerminalRunner";
import { VscodeWorkspace } from "../infrastructure/vscode/VscodeWorkspace";
import { WORKSPACE_STATE_KEY, WorkspaceStateService } from "../features/state/WorkspaceStateService";

/**
 * Composition root.
 *
 * Every adapter is constructed here and injected explicitly. This is the only
 * file that has to change when a dependency is added, and it is the only place
 * where infrastructure and features meet.
 */
export class Application implements Disposable {
	readonly services: Services;
	readonly terminals: TerminalRunner;

	private readonly disposables: Disposable[] = [];

	private constructor(context: vscode.ExtensionContext) {
		const logger = new VscodeLogger();
		const notifier = new VscodeNotifier();
		const processes = new NodeProcessRunner();
		const files = new NodeFileSystem();
		const ports = new SystemPortInspector(processes);
		const settings = new VscodeSettings();
		const workspace = new VscodeWorkspace();
		const terminals = new VscodeTerminalRunner();
		const languageModel = new CopilotLanguageModel();

		const stateStore = new VscodeStateStore<PersistedState>(
			context.workspaceState,
			WORKSPACE_STATE_KEY,
			EMPTY_PERSISTED_STATE,
		);

		const gitClient = new GitClient(processes);
		const state = new WorkspaceStateService(stateStore);
		const project = new ProjectService(state, settings, workspace, files, gitClient);
		const server = new ServerService(project, state, terminals, ports);
		const database = new DatabaseService(project, server, processes, notifier);
		const modules = new ModuleService(project, server);
		const tests = new TestService(project, server, state, terminals, ports);
		const shell = new ShellService(project, server, terminals);
		const git = new GitService(gitClient, state, notifier, logger);
		const ai = new CommitAssistantService(languageModel);

		this.terminals = terminals;
		this.services = {
			state,
			project,
			server,
			database,
			modules,
			tests,
			shell,
			git,
			ai,
			notifier,
			logger,
		};

		this.disposables.push(
			logger,
			settings,
			terminals,
			languageModel,
			state,
			project,
			server,
			git,
			ai,
		);
	}

	static async create(context: vscode.ExtensionContext): Promise<Application> {
		const application = new Application(context);
		await application.services.project.refresh();
		return application;
	}

	dispose(): void {
		disposeAll(this.disposables);
	}
}
