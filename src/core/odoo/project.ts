import {
	resolveActivationScriptPath,
	resolveOdooRootFromBinPath,
	resolvePythonExecutablePath,
} from "./paths";
import { trimmed } from "../../shared/utils/text";

/** One entry of the user's addons path list. */
export interface AddonsPath {
	readonly id: number;
	readonly name: string;
	readonly path: string;
	readonly enabled: boolean;
}

/**
 * The Odoo development environment the extension operates on.
 *
 * Everything the rest of the codebase needs to know about "where Odoo is" lives
 * here. It is a plain, serializable value: no VS Code types, no I/O.
 */
export interface OdooProject {
	/** Project root — the directory containing `odoo-bin` when it is known. */
	readonly root: string;
	/** Path (or bare name) used to invoke `odoo-bin`. */
	readonly odooBin: string;
	/** Python executable to run `odoo-bin` with, `""` to rely on `PATH`. */
	readonly pythonPath: string;
	/** Virtualenv activation script, `""` when the venv is not activated. */
	readonly venvActivate: string;
	/** Every addons path the user configured, enabled or not. */
	readonly addonsPaths: readonly AddonsPath[];
	/** Odoo version derived from the checked out branch, when known. */
	readonly version?: string;
	/** Database the project defaults to, when known. */
	readonly defaultDatabase?: string;
	/** How the project was found — useful for diagnostics in the sidebar. */
	readonly source: OdooProjectSource;
}

export type OdooProjectSource = "settings" | "workspace" | "sidebar" | "unknown";

export const DEFAULT_ODOO_BIN = "odoo-bin";

/** An empty project: nothing configured, nothing detected. */
export function emptyProject(): OdooProject {
	return {
		root: "",
		odooBin: DEFAULT_ODOO_BIN,
		pythonPath: "",
		venvActivate: "",
		addonsPaths: [],
		source: "unknown",
	};
}

/** Builds a project from raw user input, normalizing paths along the way. */
export function createProject(input: {
	root?: string;
	odooBinPath?: string;
	pythonVenv?: string;
	addonsPaths?: readonly AddonsPath[];
	version?: string;
	defaultDatabase?: string;
	source?: OdooProjectSource;
}): OdooProject {
	const odooBin = trimmed(input.odooBinPath) || DEFAULT_ODOO_BIN;
	const pythonVenv = trimmed(input.pythonVenv);

	return {
		root: trimmed(input.root) || resolveOdooRootFromBinPath(odooBin),
		odooBin,
		pythonPath: pythonVenv ? resolvePythonExecutablePath(pythonVenv) : "",
		venvActivate: pythonVenv ? resolveActivationScriptPath(pythonVenv) : "",
		addonsPaths: input.addonsPaths ?? [],
		version: trimmed(input.version) || undefined,
		defaultDatabase: trimmed(input.defaultDatabase) || undefined,
		source: input.source ?? "unknown",
	};
}

/** Addons entries that have a path at all. */
export function validAddonsPaths(project: OdooProject): AddonsPath[] {
	return project.addonsPaths.filter(addon => trimmed(addon.path) !== "");
}

/** Addons entries the user both configured and left enabled. */
export function enabledAddonsPaths(project: OdooProject): AddonsPath[] {
	return validAddonsPaths(project).filter(addon => addon.enabled !== false);
}

/** The `--addons-path` value for the project, or `""` when there is none. */
export function addonsPathArgument(project: OdooProject): string {
	return enabledAddonsPaths(project)
		.map(addon => trimmed(addon.path))
		.filter(Boolean)
		.join(",");
}

/** First configured addons path — the anchor used for branch/version lookups. */
export function primaryAddonsPath(project: OdooProject): string {
	const [first] = validAddonsPaths(project);
	return first ? trimmed(first.path) : "";
}

/** True when the project has enough information to build a runnable command. */
export function isRunnable(project: OdooProject): boolean {
	return Boolean(trimmed(project.odooBin)) && addonsPathArgument(project) !== "";
}
