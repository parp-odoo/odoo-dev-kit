/** Path helpers shared by the sidebar pages. Mirrors `src/core/odoo/paths.ts`. */

export function stripOptionalQuotes(value) {
	const text = String(value || "").trim();
	const quoted =
		(text.startsWith('"') && text.endsWith('"')) ||
		(text.startsWith("'") && text.endsWith("'"));
	return quoted ? text.slice(1, -1).trim() : text;
}

export function normalizePath(value) {
	return stripOptionalQuotes(value).replace(/\\/g, "/").replace(/\/+$/g, "");
}

/** Directory containing the given `odoo-bin` path, or `""` when not a path. */
export function resolveOdooRootFromBinPath(odooBinPath) {
	const raw = stripOptionalQuotes(odooBinPath);
	if (!raw || raw === "odoo-bin" || !/[\\/]/.test(raw)) {
		return "";
	}
	return raw.replace(/[\\/][^\\/]*$/g, "");
}
