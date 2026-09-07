import * as vscode from "vscode";

import { NotificationLevel, Notifier } from "../../core/ports";

/** VS Code implementation of {@link Notifier}. */
export class VscodeNotifier implements Notifier {
	notify(level: NotificationLevel, message: string): void {
		switch (level) {
			case "warning":
				vscode.window.showWarningMessage(message);
				return;
			case "error":
				vscode.window.showErrorMessage(message);
				return;
			default:
				vscode.window.showInformationMessage(message);
		}
	}

	info(message: string): void {
		this.notify("info", message);
	}

	warn(message: string): void {
		this.notify("warning", message);
	}

	error(message: string): void {
		this.notify("error", message);
	}

	async prompt(options: {
		title: string;
		placeholder?: string;
		value?: string;
	}): Promise<string | undefined> {
		return vscode.window.showInputBox({
			title: options.title,
			prompt: options.title,
			placeHolder: options.placeholder,
			value: options.value,
			ignoreFocusOut: true,
		});
	}
}
