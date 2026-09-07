import { OdooProject, enabledAddonsPaths } from "./project";
import { RunParameters } from "./command";
import { stripOptionalQuotes, trimmed } from "../../shared/utils/text";

/**
 * Pre-flight checks on the user's configuration.
 *
 * These ran in the webview before; they are pure functions over the project and
 * the parameters, so both the sidebar and the VS Code commands get them now.
 */

const MIN_PATH_LENGTH = 3;

export interface TestValidationInput {
	readonly database: string;
	readonly testTags: string;
	readonly port: string;
	readonly addonsPath: string;
}

/** Reasons the project cannot start a server, empty when it can. */
export function validateRunConfiguration(
	project: OdooProject,
	parameters: RunParameters = {},
): string[] {
	const errors: string[] = [];
	const enabledPaths = enabledAddonsPaths(project).map(addon => trimmed(addon.path));
	const addonsOverride = trimmed(parameters["addons-path"]);

	if (!addonsOverride && enabledPaths.length === 0) {
		errors.push("Add at least one enabled addon path or set --addons-path.");
	}
	if (enabledPaths.some(path => path.length < MIN_PATH_LENGTH)) {
		errors.push("Some enabled addon paths look invalid.");
	}

	const venv = stripOptionalQuotes(project.venvActivate || project.pythonPath);
	if (venv && venv.length < MIN_PATH_LENGTH) {
		errors.push("Python venv path looks too short.");
	}

	const odooBin = trimmed(project.odooBin);
	if (odooBin && odooBin.length < MIN_PATH_LENGTH) {
		errors.push("Odoo bin path looks too short.");
	}

	if (addonsOverride && addonsOverride.length < MIN_PATH_LENGTH) {
		errors.push("--addons-path looks too short.");
	}

	return errors;
}

/** Reasons the project cannot run tests, empty when it can. */
export function validateTestConfiguration(input: TestValidationInput): string[] {
	const errors: string[] = [];
	const port = trimmed(input.port);

	if (!trimmed(input.addonsPath)) {
		errors.push("Add at least one enabled addon path or set --addons-path.");
	}
	if (!trimmed(input.database)) {
		errors.push("Set a database name (-d) before running tests.");
	}
	if (!port) {
		errors.push("Set a test port (-p).");
	} else if (!/^\d+$/.test(port)) {
		errors.push("Test port must be numeric.");
	}
	if (!trimmed(input.testTags)) {
		errors.push("Set test tags (--test-tags).");
	}

	return errors;
}
