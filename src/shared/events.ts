/**
 * Minimal, dependency-free event primitives.
 *
 * Core and feature services must stay usable outside of VS Code, so they cannot
 * rely on `vscode.EventEmitter`. This is the smallest thing that gives us typed
 * events plus disposable subscriptions.
 */

export interface Disposable {
	dispose(): void;
}

export type Listener<T> = (event: T) => void;

export type Event<T> = (listener: Listener<T>) => Disposable;

export class Emitter<T> implements Disposable {
	private listeners = new Set<Listener<T>>();

	readonly event: Event<T> = listener => {
		this.listeners.add(listener);
		return {
			dispose: () => {
				this.listeners.delete(listener);
			},
		};
	};

	fire(value: T): void {
		// Copy so a listener disposing itself mid-dispatch cannot break iteration.
		for (const listener of [...this.listeners]) {
			listener(value);
		}
	}

	dispose(): void {
		this.listeners.clear();
	}
}

/** Disposes every disposable in the list and empties it. */
export function disposeAll(disposables: Disposable[]): void {
	while (disposables.length) {
		disposables.pop()?.dispose();
	}
}
