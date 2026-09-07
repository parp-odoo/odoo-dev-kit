import {
	OdooProject,
	createProject,
	emptyProject,
	isRunnable,
	primaryAddonsPath,
} from "../../core/odoo/project";
import { AddonsPathConfig, OdooWorkspaceConfig, PersistedState } from "../../shared/types";
import { Disposable, Emitter, disposeAll } from "../../shared/events";
import { FileSystem, SettingsReader, WorkspaceReader } from "../../core/ports";
import { GitClient } from "../git/GitClient";
import { OdooCommandFactory } from "../../core/odoo/command";
import { WorkspaceStateService } from "../state/WorkspaceStateService";
import { getDatabaseNameForBranch, getVersionFromBranch } from "../../core/odoo/version";
import { trimmed } from "../../shared/utils/text";

interface DetectedBranch {
	readonly anchor: string;
	readonly version?: string;
	readonly database?: string;
}

/**
 * Resolves the Odoo project the extension operates on.
 *
 * Three sources of configuration, in decreasing priority:
 *   1. `odooDevKit.*` settings — explicit user intent,
 *   2. the sidebar configuration persisted in workspace state,
 *   3. detection: an `odoo-bin` sitting in an open workspace folder.
 *
 * On top of that it derives the Odoo version — and with it the conventional
 * `testdb-<version>` database — from the branch checked out in the first addons
 * repository, which is what the sidebar used to do by hand.
 *
 * Detection is deliberately shallow. The point of this class is that there is
 * one place to make it smarter later.
 */
export class ProjectService implements Disposable {
	private project: OdooProject = emptyProject();
	private detected: DetectedBranch = { anchor: "" };
	private readonly changeEmitter = new Emitter<OdooProject>();
	private readonly disposables: Disposable[] = [];

	readonly onDidChangeProject = this.changeEmitter.event;

	constructor(
		private readonly state: WorkspaceStateService,
		private readonly settings: SettingsReader,
		private readonly workspace: WorkspaceReader,
		private readonly files: FileSystem,
		private readonly git: GitClient,
	) {
		this.disposables.push(
			this.settings.onDidChange(() => void this.refresh()),
			this.changeEmitter,
		);
	}

	/** The last resolved project. Never `undefined`; may be empty. */
	get current(): OdooProject {
		return this.project;
	}

	/** A command factory bound to the current project. */
	get commands(): OdooCommandFactory {
		return new OdooCommandFactory(this.project);
	}

	/** True when the project has enough configuration to run Odoo. */
	get isRunnable(): boolean {
		return isRunnable(this.project);
	}

	/** Repository used to look up the branch the project is on. */
	get anchorPath(): string {
		return primaryAddonsPath(this.project) || this.project.root;
	}

	/**
	 * Re-resolves the project and notifies listeners when it changed.
	 *
	 * @param force re-reads the git branch even if the anchor repository did
	 * not change. Resolution is otherwise cached, because it runs on every
	 * sidebar edit.
	 */
	async refresh(options: { force?: boolean } = {}): Promise<OdooProject> {
		const resolved = await this.resolve(this.state.get(), options.force ?? false);
		const changed = JSON.stringify(resolved) !== JSON.stringify(this.project);
		this.project = resolved;
		if (changed) {
			this.changeEmitter.fire(resolved);
		}
		return resolved;
	}

	dispose(): void {
		disposeAll(this.disposables);
	}

	private async resolve(state: PersistedState, force: boolean): Promise<OdooProject> {
		const config = (state.config ?? {}) as Partial<OdooWorkspaceConfig>;

		const settingsBin = trimmed(this.settings.get<string>("odooBinPath", ""));
		const settingsPython = trimmed(this.settings.get<string>("pythonPath", ""));
		const settingsAddons = this.settings.get<string[]>("addonsPaths", []);
		const settingsDatabase = trimmed(this.settings.get<string>("defaultDatabase", ""));

		const sidebarBin = trimmed(config.odooBinPath);
		const sidebarPython = trimmed(config.pythonVenv);
		const sidebarAddons = normalizeAddons(config.addons ?? []);

		const detectedBin = settingsBin || sidebarBin ? "" : await this.detectOdooBin();
		const addonsPaths = settingsAddons.length ? fromSettingsAddons(settingsAddons) : sidebarAddons;

		const base = createProject({
			odooBinPath: settingsBin || sidebarBin || detectedBin,
			pythonVenv: settingsPython || sidebarPython,
			addonsPaths,
			source: pickSource(
				Boolean(settingsBin) || settingsAddons.length > 0,
				Boolean(sidebarBin) || sidebarAddons.length > 0,
				Boolean(detectedBin),
			),
		});

		const detected = await this.detectBranch(
			primaryAddonsPath(base) || base.root,
			config.autoDetectDbName !== false,
			force,
		);

		return {
			...base,
			version: detected.version,
			defaultDatabase: settingsDatabase || detected.database,
		};
	}

	/** Looks for `odoo-bin` directly inside each open workspace folder. */
	private async detectOdooBin(): Promise<string> {
		for (const root of this.workspace.rootPaths) {
			const candidate = this.files.join(root, "odoo-bin");
			if (await this.files.exists(candidate)) {
				return candidate;
			}
		}
		return "";
	}

	/**
	 * Reads the branch of the anchor repository to derive the Odoo version.
	 * Cached per repository: this runs on every sidebar edit.
	 */
	private async detectBranch(
		anchor: string,
		enabled: boolean,
		force: boolean,
	): Promise<DetectedBranch> {
		if (!enabled || !anchor) {
			this.detected = { anchor };
			return this.detected;
		}
		if (!force && this.detected.anchor === anchor) {
			return this.detected;
		}

		try {
			const branch = await this.git.currentBranch(anchor);
			this.detected = branch
				? {
						anchor,
						version: getVersionFromBranch(branch),
						database: getDatabaseNameForBranch(branch),
					}
				: { anchor };
		} catch {
			// Not a git repository, or git is unavailable: the project simply has
			// no detected version.
			this.detected = { anchor };
		}
		return this.detected;
	}
}

function normalizeAddons(addons: readonly AddonsPathConfig[]) {
	return addons.map((addon, index) => ({
		id: addon.id ?? index,
		name: trimmed(addon.name),
		path: trimmed(addon.path),
		enabled: addon.enabled !== false,
	}));
}

function fromSettingsAddons(paths: readonly string[]) {
	return paths
		.map(trimmed)
		.filter(Boolean)
		.map((path, index) => ({ id: index, name: "", path, enabled: true }));
}

function pickSource(fromSettings: boolean, fromSidebar: boolean, fromWorkspace: boolean) {
	if (fromSettings) {
		return "settings" as const;
	}
	if (fromSidebar) {
		return "sidebar" as const;
	}
	return fromWorkspace ? ("workspace" as const) : ("unknown" as const);
}
