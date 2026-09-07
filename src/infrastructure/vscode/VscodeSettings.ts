import * as vscode from "vscode";

import { Disposable, Emitter } from "../../shared/events";
import { SettingsReader } from "../../core/ports";

export const CONFIGURATION_SECTION = "odooDevKit";

/** Reads the `odooDevKit.*` settings and reports changes to them. */
export class VscodeSettings implements SettingsReader, Disposable {
	private readonly changeEmitter = new Emitter<void>();
	private readonly subscription: vscode.Disposable;

	readonly onDidChange = this.changeEmitter.event;

	constructor(private readonly section: string = CONFIGURATION_SECTION) {
		this.subscription = vscode.workspace.onDidChangeConfiguration(event => {
			if (event.affectsConfiguration(this.section)) {
				this.changeEmitter.fire();
			}
		});
	}

	get<T>(key: string, fallback: T): T {
		return vscode.workspace.getConfiguration(this.section).get<T>(key, fallback);
	}

	dispose(): void {
		this.subscription.dispose();
		this.changeEmitter.dispose();
	}
}
