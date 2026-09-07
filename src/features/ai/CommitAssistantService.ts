import { Disposable, Emitter, disposeAll } from "../../shared/events";
import { LanguageModelClient } from "../../core/ports";
import { getPrompt } from "../../shared/prompts";

const REQUEST_KEY = "improveCommit";

/**
 * Rewrites commit messages in the Odoo house style using the editor's chat
 * model. It exposes availability as an event instead of pushing webview
 * messages from inside the service.
 */
export class CommitAssistantService implements Disposable {
	private readonly availabilityEmitter = new Emitter<boolean>();
	private readonly disposables: Disposable[] = [];

	readonly onDidChangeAvailability = this.availabilityEmitter.event;

	constructor(private readonly model: LanguageModelClient) {
		this.disposables.push(
			this.model.onDidChangeAvailability(available =>
				this.availabilityEmitter.fire(available),
			),
			this.availabilityEmitter,
		);
	}

	get available(): boolean {
		return this.model.available;
	}

	/** @throws when the model is unavailable or the request fails. */
	async improveCommitMessage(raw: string): Promise<string> {
		const text = (raw ?? "").trim();
		if (!text) {
			throw new Error("Please enter a commit message first.");
		}
		return this.model.complete(getPrompt("IMP_COMMIT", { raw: text }), REQUEST_KEY);
	}

	cancel(): void {
		this.model.cancel(REQUEST_KEY);
	}

	dispose(): void {
		disposeAll(this.disposables);
	}
}
