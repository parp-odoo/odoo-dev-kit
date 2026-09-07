import * as vscode from "vscode";

import { StateStore } from "../../core/ports";

/** Typed view over a VS Code memento entry. */
export class VscodeStateStore<T> implements StateStore<T> {
	constructor(
		private readonly memento: vscode.Memento,
		private readonly key: string,
		private readonly fallback: T,
	) {}

	get(): T {
		return this.memento.get<T>(this.key) ?? this.fallback;
	}

	async update(value: T): Promise<void> {
		await this.memento.update(this.key, value);
	}
}
