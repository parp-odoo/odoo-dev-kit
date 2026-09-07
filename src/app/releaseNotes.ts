import * as vscode from "vscode";

import { Logger } from "../core/ports";

const EXTENSION_ID = "ParthPatel.odoo-dev-kit";
const LAST_VERSION_KEY = "odooDevKit.lastVersion";

/** Opens the changelog the first time the user runs a new version. */
export async function showReleaseNotesIfUpdated(
	context: vscode.ExtensionContext,
	logger: Logger,
): Promise<void> {
	const extension = vscode.extensions.getExtension(EXTENSION_ID);
	const currentVersion = String(extension?.packageJSON?.version ?? "").trim();
	if (!currentVersion) {
		return;
	}

	const previousVersion = context.globalState.get<string>(LAST_VERSION_KEY);
	await context.globalState.update(LAST_VERSION_KEY, currentVersion);

	// Don't show on first install, and don't re-show for the same version.
	if (!previousVersion || previousVersion === currentVersion) {
		return;
	}

	try {
		const changelogUri = vscode.Uri.joinPath(context.extensionUri, "CHANGELOG.md");
		await vscode.commands.executeCommand("markdown.showPreviewToSide", changelogUri);
		vscode.window.showInformationMessage(
			`Odoo Dev Kit updated (${previousVersion} → ${currentVersion}). Opening release notes…`,
		);
	} catch (error) {
		logger.warn("Could not open the changelog preview", error);
	}
}
