/**
 * Odoo version helpers.
 *
 * Odoo development branches encode the target version in their name
 * (`master`, `saas-17.4`, `17.0-my-fix`), which the extension uses to derive
 * database names and to pick the branch to rebase on.
 */

export const MASTER_VERSION = "master";

/** Extracts the Odoo version a branch targets, falling back to the branch name. */
export function getVersionFromBranch(branch: string): string {
	if (branch === MASTER_VERSION || branch.startsWith(`${MASTER_VERSION}-`)) {
		return MASTER_VERSION;
	}

	const saasMatch = branch.match(/(saas-\d+\.\d+)/);
	if (saasMatch) {
		return saasMatch[1];
	}

	const versionMatch = branch.match(/(\d+\.0)/);
	if (versionMatch) {
		return versionMatch[1];
	}

	return branch;
}

/** Conventional database name for a branch, e.g. `testdb-17.0`. */
export function getDatabaseNameForBranch(branch: string): string {
	return `testdb-${getVersionFromBranch(branch)}`;
}
