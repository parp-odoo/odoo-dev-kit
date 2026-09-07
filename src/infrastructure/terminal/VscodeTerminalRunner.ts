import * as vscode from "vscode";

import { Disposable, Emitter, disposeAll } from "../../shared/events";
import { TerminalExecution, TerminalKind, TerminalRunner } from "../../core/ports";

const TERMINAL_NAMES: Record<TerminalKind, string> = {
	server: "Odoo Server",
	tests: "Odoo Tests",
	shell: "Odoo Shell",
};

/** Ctrl-C, the same interrupt the previous terminal service sent. */
const SIGINT = "\u0003";

/**
 * Owns every terminal the extension creates and turns VS Code terminal events
 * into port-level events.
 *
 * Previously two different classes each kept a private terminal map, and the
 * sidebar provider listened for terminal closure on a terminal it never
 * created, so the server never reported that it had stopped.
 */
export class VscodeTerminalRunner implements TerminalRunner, Disposable {
	private readonly terminals = new Map<TerminalKind, vscode.Terminal>();
	private readonly shown = new Set<TerminalKind>();
	private readonly executions = new Map<TerminalKind, vscode.TerminalShellExecution>();
	private readonly disposables: Disposable[] = [];

	private readonly closeEmitter = new Emitter<TerminalKind>();
	private readonly endEmitter = new Emitter<TerminalExecution>();

	readonly onDidCloseTerminal = this.closeEmitter.event;
	readonly onDidEndExecution = this.endEmitter.event;

	constructor() {
		this.disposables.push(
			vscode.window.onDidCloseTerminal(terminal => this.handleClose(terminal)),
			vscode.window.onDidEndTerminalShellExecution(event => this.handleEndExecution(event)),
			this.closeEmitter,
			this.endEmitter,
		);
	}

	execute(kind: TerminalKind, commandLine: string, options: { show?: boolean } = {}): void {
		const terminal = this.terminal(kind, options.show ?? true);

		if (terminal.shellIntegration) {
			this.executions.set(kind, terminal.shellIntegration.executeCommand(commandLine));
		} else {
			// Without shell integration we cannot observe completion; the
			// terminal closing is then the only "stopped" signal we get.
			this.executions.delete(kind);
			terminal.sendText(`${commandLine}\n`);
		}
	}

	interrupt(kind: TerminalKind): void {
		this.terminals.get(kind)?.sendText(SIGINT);
	}

	dispose(kind?: TerminalKind): void {
		if (kind === undefined) {
			for (const terminal of this.terminals.values()) {
				terminal.dispose();
			}
			this.terminals.clear();
			this.shown.clear();
			this.executions.clear();
			disposeAll(this.disposables);
			return;
		}

		this.terminals.get(kind)?.dispose();
		this.terminals.delete(kind);
		this.shown.delete(kind);
		this.executions.delete(kind);
	}

	/** True when a terminal for this role currently exists. */
	has(kind: TerminalKind): boolean {
		return this.terminals.has(kind);
	}

	private terminal(kind: TerminalKind, show: boolean): vscode.Terminal {
		let terminal = this.terminals.get(kind);
		if (!terminal) {
			terminal = vscode.window.createTerminal({ name: TERMINAL_NAMES[kind] });
			this.terminals.set(kind, terminal);
		}
		// Only steal focus the first time, as the previous implementation did.
		if (show && !this.shown.has(kind)) {
			terminal.show();
			this.shown.add(kind);
		}
		return terminal;
	}

	private kindOf(terminal: vscode.Terminal): TerminalKind | undefined {
		for (const [kind, candidate] of this.terminals) {
			if (candidate === terminal) {
				return kind;
			}
		}
		return undefined;
	}

	private handleClose(terminal: vscode.Terminal): void {
		const kind = this.kindOf(terminal);
		if (!kind) {
			return;
		}
		this.terminals.delete(kind);
		this.shown.delete(kind);
		this.executions.delete(kind);
		this.closeEmitter.fire(kind);
	}

	private handleEndExecution(event: vscode.TerminalShellExecutionEndEvent): void {
		const kind = this.kindOf(event.terminal);
		if (!kind || this.executions.get(kind) !== event.execution) {
			return;
		}
		this.executions.delete(kind);
		this.endEmitter.fire({ kind, commandLine: event.execution.commandLine.value });
	}
}
