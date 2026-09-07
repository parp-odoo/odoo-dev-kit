import { CommitAssistantService } from "../features/ai/CommitAssistantService";
import { DatabaseService } from "../features/database/DatabaseService";
import { GitService } from "../features/git/GitService";
import { ModuleService } from "../features/module/ModuleService";
import { ProjectService } from "../features/project/ProjectService";
import { ServerService } from "../features/server/ServerService";
import { ShellService } from "../features/shell/ShellService";
import { TestService } from "../features/tests/TestService";
import { WorkspaceStateService } from "../features/state/WorkspaceStateService";
import { Logger, Notifier } from "../core/ports";

/**
 * The extension's services, by name and by type.
 *
 * This replaces the old string-keyed registry: there is no `getService<T>(name)`
 * that can miss, no `any`, and the compiler knows every dependency. Adding a
 * feature means adding one field here and constructing it in `Application`.
 */
export interface Services {
	readonly state: WorkspaceStateService;
	readonly project: ProjectService;
	readonly server: ServerService;
	readonly database: DatabaseService;
	readonly modules: ModuleService;
	readonly tests: TestService;
	readonly shell: ShellService;
	readonly git: GitService;
	readonly ai: CommitAssistantService;
	readonly notifier: Notifier;
	readonly logger: Logger;
}
