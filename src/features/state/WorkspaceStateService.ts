import { Emitter } from "../../shared/events";
import { PersistedState } from "../../shared/types";
import { StateStore } from "../../core/ports";

export const WORKSPACE_STATE_KEY = "odooDevKit.webviewState";

/**
 * Single owner of the persisted sidebar state.
 *
 * The git feature and the project resolver used to read this memento key
 * directly with `any`; they now go through this typed service and are notified
 * when it changes.
 */
export class WorkspaceStateService {
	private readonly changeEmitter = new Emitter<PersistedState>();

	readonly onDidChange = this.changeEmitter.event;

	constructor(private readonly store: StateStore<PersistedState>) {}

	get(): PersistedState {
		return this.store.get() ?? {};
	}

	async replace(state: PersistedState): Promise<void> {
		await this.store.update(state ?? {});
		this.changeEmitter.fire(this.get());
	}

	/** Shallow merge, used when a feature owns only part of the state. */
	async patch(patch: Partial<PersistedState>): Promise<void> {
		await this.replace({ ...this.get(), ...patch });
	}

	dispose(): void {
		this.changeEmitter.dispose();
	}
}
