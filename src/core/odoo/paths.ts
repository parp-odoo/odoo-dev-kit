import { stripOptionalQuotes } from "../../shared/utils/text";

/**
 * Path normalization for the Python environment a project runs on.
 *
 * Users type wildly different things into the "Python venv" field: a venv
 * directory, a `bin/python` binary, a `bin/activate` script, or even a pasted
 * `source .../activate` line. These helpers turn any of those into the two
 * forms the command factory needs.
 */

function pathSeparatorOf(value: string): string {
	return value.includes("\\") ? "\\" : "/";
}

/** Resolves the python executable to invoke, or `""` when unknown. */
export function resolvePythonExecutablePath(rawVenv: string): string {
	const normalized = stripOptionalQuotes(rawVenv);
	if (!normalized) {
		return "";
	}

	const withoutSource = normalized.replace(/^source\s+/i, "").trim();
	const withoutActivate = withoutSource.replace(/[\\/]+bin[\\/]activate$/i, "");
	const cleaned = withoutActivate.replace(/[\\/]+$/g, "");
	if (!cleaned) {
		return "";
	}

	const isPythonBinary =
		/[\\/]bin[\\/]python(?:\d+(?:\.\d+)*)?$/i.test(cleaned) ||
		/[\\/]python(?:\d+(?:\.\d+)*)?$/i.test(cleaned);

	if (isPythonBinary) {
		return cleaned;
	}

	const sep = pathSeparatorOf(cleaned);
	return `${cleaned}${sep}bin${sep}python`;
}

/** Resolves the venv activation script, or `""` when unknown. */
export function resolveActivationScriptPath(rawVenv: string): string {
	const normalized = stripOptionalQuotes(rawVenv);
	if (!normalized) {
		return "";
	}

	const withoutSource = normalized.replace(/^(?:source|\.)\s+/i, "").trim();
	const cleaned = withoutSource.replace(/[\\/]+$/g, "");
	if (!cleaned) {
		return "";
	}

	if (/[\\/]bin[\\/]activate$/i.test(cleaned)) {
		return cleaned;
	}

	const sep = pathSeparatorOf(cleaned);
	const fromPython = cleaned.replace(/[\\/]bin[\\/]python(?:\d+(?:\.\d+)*)?$/i, "");
	if (fromPython !== cleaned) {
		return `${fromPython}${sep}bin${sep}activate`;
	}

	return `${cleaned}${sep}bin${sep}activate`;
}

/** Strips quotes and trailing separators, and normalizes to forward slashes. */
export function normalizePath(value: unknown): string {
	return stripOptionalQuotes(value)
		.replace(/\\/g, "/")
		.replace(/\/+$/g, "");
}

/** Directory containing the given `odoo-bin` path, or `""` when not a path. */
export function resolveOdooRootFromBinPath(odooBinPath: string): string {
	const raw = stripOptionalQuotes(odooBinPath);
	if (!raw || raw === "odoo-bin" || !/[\\/]/.test(raw)) {
		return "";
	}
	return raw.replace(/[\\/][^\\/]*$/g, "");
}
