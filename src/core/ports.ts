import { Disposable, Event } from "../shared/events";

/**
 * Ports: everything the feature services need from the outside world.
 *
 * Feature services depend only on these interfaces, never on `vscode` or
 * `child_process`. `src/infrastructure` provides the real implementations and
 * tests provide fakes.
 */

export interface ProcessResult {
	readonly stdout: string;
	readonly stderr: string;
	readonly exitCode: number;
}

export interface ProcessOptions {
	readonly cwd?: string;
}

/** Runs short-lived child processes and reports their output. */
export interface ProcessRunner {
	/** Runs a binary with an argument list — no shell, no quoting hazards. */
	run(file: string, args: readonly string[], options?: ProcessOptions): Promise<ProcessResult>;
	/** Runs a full command line through the platform shell. */
	runShell(commandLine: string, options?: ProcessOptions): Promise<ProcessResult>;
}

/** Finds and frees the process occupying a TCP port. */
export interface PortInspector {
	findListeners(port: string): Promise<number[]>;
	killListeners(port: string): Promise<number[]>;
}

/** Terminals are addressed by role, so features never hold terminal objects. */
export type TerminalKind = "server" | "tests" | "shell";

export interface TerminalExecution {
	readonly kind: TerminalKind;
	readonly commandLine: string;
}

/** Long-running, user-visible command execution. */
export interface TerminalRunner {
	execute(kind: TerminalKind, commandLine: string, options?: { show?: boolean }): void;
	/** Sends SIGINT (Ctrl-C) to whatever runs in the terminal. */
	interrupt(kind: TerminalKind): void;
	dispose(kind: TerminalKind): void;
	/** Fires when the user closes a terminal the extension owns. */
	readonly onDidCloseTerminal: Event<TerminalKind>;
	/** Fires when a command started through `execute` ends. */
	readonly onDidEndExecution: Event<TerminalExecution>;
}

export type NotificationLevel = "info" | "warning" | "error";

/** User-facing messaging and prompting. */
export interface Notifier {
	notify(level: NotificationLevel, message: string): void;
	info(message: string): void;
	warn(message: string): void;
	error(message: string): void;
	/** Asks the user for a single line of text. `undefined` means cancelled. */
	prompt(options: {
		title: string;
		placeholder?: string;
		value?: string;
	}): Promise<string | undefined>;
}

/** Read-only filesystem access, limited to what project detection needs. */
export interface FileSystem {
	exists(path: string): Promise<boolean>;
	readFile(path: string): Promise<string>;
	join(...segments: string[]): string;
}

/** Typed access to a persisted blob (VS Code's workspace memento in practice). */
export interface StateStore<T> {
	get(): T;
	update(value: T): Promise<void>;
}

/** Read access to the `odooDevKit.*` settings. */
export interface SettingsReader {
	get<T>(key: string, fallback: T): T;
	readonly onDidChange: Event<void>;
}

/** The folders currently open in the editor. */
export interface WorkspaceReader {
	readonly rootPaths: readonly string[];
}

/** Optional chat model access, used for commit message assistance. */
export interface LanguageModelClient {
	readonly available: boolean;
	readonly onDidChangeAvailability: Event<boolean>;
	complete(prompt: string, requestKey: string): Promise<string>;
	cancel(requestKey: string): void;
}

export interface Logger {
	info(message: string, ...details: unknown[]): void;
	warn(message: string, ...details: unknown[]): void;
	error(message: string, ...details: unknown[]): void;
}

export type { Disposable, Event };
