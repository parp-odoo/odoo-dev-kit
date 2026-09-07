/** Quotes a shell token only when it contains whitespace or quotes. */
export function quoteArgument(value: string | number | boolean): string {
	const text = String(value);
	if (/[\s"]/.test(text)) {
		return `"${text.replace(/"/g, '\\"')}"`;
	}
	return text;
}

/** Removes one layer of surrounding single or double quotes. */
export function stripOptionalQuotes(value: unknown): string {
	const text = String(value ?? "").trim();
	const quoted =
		(text.startsWith('"') && text.endsWith('"')) ||
		(text.startsWith("'") && text.endsWith("'"));
	return quoted ? text.slice(1, -1).trim() : text;
}

/** `String(value).trim()` that tolerates `undefined`/`null`. */
export function trimmed(value: unknown): string {
	return String(value ?? "").trim();
}

/** Splits a comma or whitespace separated list into non-empty entries. */
export function splitList(value: unknown): string[] {
	return trimmed(value)
		.split(/[,\s]+/)
		.map(entry => entry.trim())
		.filter(Boolean);
}
