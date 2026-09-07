import * as vscode from "vscode";

import { Disposable, Emitter, disposeAll } from "../../shared/events";
import { LanguageModelClient } from "../../core/ports";

/**
 * Copilot Chat adapter for {@link LanguageModelClient}.
 *
 * Availability is polled once at startup and refreshed whenever VS Code reports
 * a change in the installed chat models.
 */
export class CopilotLanguageModel implements LanguageModelClient, Disposable {
	private model?: vscode.LanguageModelChat;
	private readonly cancellations = new Map<string, vscode.CancellationTokenSource>();
	private readonly disposables: Disposable[] = [];
	private readonly availabilityEmitter = new Emitter<boolean>();

	readonly onDidChangeAvailability = this.availabilityEmitter.event;

	constructor(private readonly vendor = "copilot") {
		this.disposables.push(
			vscode.lm.onDidChangeChatModels(() => void this.refresh()),
			this.availabilityEmitter,
		);
		void this.refresh();
	}

	get available(): boolean {
		return Boolean(this.model);
	}

	async complete(prompt: string, requestKey: string): Promise<string> {
		if (!this.model) {
			throw new Error("GitHub Copilot Chat is unavailable.");
		}

		const cancellation = this.startRequest(requestKey);
		try {
			const response = await this.model.sendRequest(
				[vscode.LanguageModelChatMessage.User(prompt)],
				{},
				cancellation.token,
			);

			let result = "";
			for await (const chunk of response.text) {
				result += chunk;
			}
			return result.trim();
		} finally {
			this.cancellations.delete(requestKey);
			cancellation.dispose();
		}
	}

	cancel(requestKey: string): void {
		const existing = this.cancellations.get(requestKey);
		if (existing) {
			existing.cancel();
			existing.dispose();
			this.cancellations.delete(requestKey);
		}
	}

	dispose(): void {
		for (const cancellation of this.cancellations.values()) {
			cancellation.cancel();
			cancellation.dispose();
		}
		this.cancellations.clear();
		disposeAll(this.disposables);
	}

	private startRequest(requestKey: string): vscode.CancellationTokenSource {
		this.cancel(requestKey);
		const cancellation = new vscode.CancellationTokenSource();
		this.cancellations.set(requestKey, cancellation);
		return cancellation;
	}

	private async refresh(): Promise<void> {
		try {
			const [model] = await vscode.lm.selectChatModels({ vendor: this.vendor });
			this.model = model;
		} catch {
			this.model = undefined;
		}
		this.availabilityEmitter.fire(this.available);
	}
}
