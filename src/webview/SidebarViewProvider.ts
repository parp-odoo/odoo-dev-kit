import * as vscode from "vscode";

import { Disposable, disposeAll } from "../shared/events";
import { Services } from "../app/Services";
import { WebviewController } from "./WebviewController";
import { getWebviewHtml } from "./html";

/**
 * Thin VS Code adapter for the sidebar.
 *
 * Its whole job is: render the document, and connect the webview's message
 * channel to a {@link WebviewController}. No Odoo logic, no terminals, no state.
 */
export class SidebarViewProvider implements vscode.WebviewViewProvider, Disposable {
	static readonly viewType = "odoo-dev-kit-sidebar";

	/** Disposables for the currently resolved view, replaced on each resolve. */
	private viewDisposables: Disposable[] = [];
	private controller?: WebviewController;

	constructor(
		private readonly extensionUri: vscode.Uri,
		private readonly services: Services,
	) {}

	resolveWebviewView(webviewView: vscode.WebviewView): void {
		const { webview } = webviewView;

		webview.options = {
			enableScripts: true,
			localResourceRoots: [this.extensionUri],
		};
		webview.html = getWebviewHtml(webview, this.extensionUri);

		// A view can be resolved more than once (e.g. after being hidden).
		disposeAll(this.viewDisposables);

		const controller = new WebviewController(this.services, webview);
		this.controller = controller;
		this.viewDisposables = [
			controller,
			webview.onDidReceiveMessage(message => void controller.handle(message)),
		];

		webviewView.onDidDispose(() => {
			if (this.controller === controller) {
				disposeAll(this.viewDisposables);
				this.controller = undefined;
			}
		});
	}

	dispose(): void {
		disposeAll(this.viewDisposables);
		this.controller = undefined;
	}
}
