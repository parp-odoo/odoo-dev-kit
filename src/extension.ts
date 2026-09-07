import * as vscode from "vscode";

import { Application } from "./app/Application";
import { SidebarViewProvider } from "./webview/SidebarViewProvider";
import { registerCommands } from "./commands";
import { showReleaseNotesIfUpdated } from "./app/releaseNotes";

/**
 * Activation is deliberately boring: build the application, register the VS
 * Code surfaces it exposes, and hand everything to the subscription list.
 */
export async function activate(context: vscode.ExtensionContext): Promise<void> {
	const application = await Application.create(context);
	const { services } = application;

	context.subscriptions.push(application);
	context.subscriptions.push(...registerCommands(services));

	const sidebar = new SidebarViewProvider(context.extensionUri, services);
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(SidebarViewProvider.viewType, sidebar),
		sidebar,
	);

	services.logger.info("Odoo Dev Kit activated");
	void showReleaseNotesIfUpdated(context, services.logger);
}

export function deactivate(): void {}
