import { EnabledCliOptions } from "../core/odoo/cliOptions";

/**
 * The shapes the sidebar persists into workspace state.
 *
 * This used to be an untyped blob passed around as `any`. It is now the
 * contract between the webview and the extension host: the sidebar writes it,
 * the project resolver and the git feature read it.
 */

export interface AddonsPathConfig {
	id: number;
	name: string;
	path: string;
	enabled?: boolean;
}

export interface GitRepositoryConfig {
	id?: number;
	path: string;
	/** Remote holding the official branches, e.g. `odoo`. */
	base: string;
	/** Remote the user pushes their work to, e.g. `odoo-dev`. */
	dev: string;
}

export interface OdooWorkspaceConfig {
	addons: AddonsPathConfig[];
	cliOptions: EnabledCliOptions;
	pythonVenv: string;
	odooBinPath: string;
	autoDetectDbName: boolean;
}

export interface TestingConfig {
	testTags: string;
	port: string;
}

/** Values typed into the enabled CLI option fields, keyed by option name. */
export type ServerParameters = Record<string, string | number | boolean | undefined>;

export interface PersistedState {
	activePage?: string;
	config?: Partial<OdooWorkspaceConfig>;
	params?: ServerParameters;
	testing?: Partial<TestingConfig>;
	gitPaths?: GitRepositoryConfig[];
	/** Checked-out branches grouped by Odoo version. */
	gitHistory?: Record<string, string[]>;
	gitCommitMessage?: string;
}

export const EMPTY_PERSISTED_STATE: PersistedState = {};

export function defaultWorkspaceConfig(): OdooWorkspaceConfig {
	return {
		addons: [],
		cliOptions: {},
		pythonVenv: "",
		odooBinPath: "",
		autoDetectDbName: true,
	};
}

export function defaultTestingConfig(): TestingConfig {
	return { testTags: "", port: "" };
}
