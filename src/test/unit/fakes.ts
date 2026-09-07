import {
	FileSystem,
	LanguageModelClient,
	NotificationLevel,
	Notifier,
	PortInspector,
	ProcessOptions,
	ProcessResult,
	ProcessRunner,
	SettingsReader,
	StateStore,
	TerminalExecution,
	TerminalKind,
	TerminalRunner,
	WorkspaceReader,
} from "../../core/ports";
import { Emitter } from "../../shared/events";
import { PersistedState } from "../../shared/types";

/** In-memory doubles for the infrastructure ports, shared by the unit tests. */

export interface RecordedProcess {
	file: string;
	args: string[];
	cwd?: string;
}

export class FakeProcessRunner implements ProcessRunner {
	readonly calls: RecordedProcess[] = [];
	/** Responses keyed by `"<file> <args joined>"`, matched by prefix. */
	private readonly responses = new Map<string, ProcessResult>();
	private fallback: ProcessResult = { stdout: "", stderr: "", exitCode: 0 };

	respondTo(commandPrefix: string, result: Partial<ProcessResult>): this {
		this.responses.set(commandPrefix, { stdout: "", stderr: "", exitCode: 0, ...result });
		return this;
	}

	respondWith(result: Partial<ProcessResult>): this {
		this.fallback = { stdout: "", stderr: "", exitCode: 0, ...result };
		return this;
	}

	async run(file: string, args: readonly string[], options: ProcessOptions = {}) {
		this.calls.push({ file, args: [...args], cwd: options.cwd });
		return this.lookup(`${file} ${args.join(" ")}`);
	}

	async runShell(commandLine: string, options: ProcessOptions = {}) {
		this.calls.push({ file: commandLine, args: [], cwd: options.cwd });
		return this.lookup(commandLine);
	}

	private lookup(commandLine: string): ProcessResult {
		for (const [prefix, result] of this.responses) {
			if (commandLine.startsWith(prefix)) {
				return result;
			}
		}
		return this.fallback;
	}
}

export class FakePortInspector implements PortInspector {
	readonly killed: string[] = [];

	async findListeners(): Promise<number[]> {
		return [];
	}

	async killListeners(port: string): Promise<number[]> {
		this.killed.push(port);
		return [];
	}
}

export class FakeTerminalRunner implements TerminalRunner {
	readonly executed: { kind: TerminalKind; commandLine: string }[] = [];
	readonly interrupted: TerminalKind[] = [];
	readonly disposed: TerminalKind[] = [];

	private readonly closeEmitter = new Emitter<TerminalKind>();
	private readonly endEmitter = new Emitter<TerminalExecution>();

	readonly onDidCloseTerminal = this.closeEmitter.event;
	readonly onDidEndExecution = this.endEmitter.event;

	execute(kind: TerminalKind, commandLine: string): void {
		this.executed.push({ kind, commandLine });
	}

	interrupt(kind: TerminalKind): void {
		this.interrupted.push(kind);
	}

	dispose(kind: TerminalKind): void {
		this.disposed.push(kind);
	}

	/** Simulates the user closing the terminal. */
	close(kind: TerminalKind): void {
		this.closeEmitter.fire(kind);
	}

	/** Simulates a shell execution finishing. */
	endExecution(kind: TerminalKind, commandLine = ""): void {
		this.endEmitter.fire({ kind, commandLine });
	}
}

export class FakeNotifier implements Notifier {
	readonly messages: { level: NotificationLevel; message: string }[] = [];
	promptAnswer: string | undefined;

	notify(level: NotificationLevel, message: string): void {
		this.messages.push({ level, message });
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

	async prompt(): Promise<string | undefined> {
		return this.promptAnswer;
	}

	of(level: NotificationLevel): string[] {
		return this.messages.filter(entry => entry.level === level).map(entry => entry.message);
	}
}

export class FakeStateStore implements StateStore<PersistedState> {
	constructor(private value: PersistedState = {}) {}

	get(): PersistedState {
		return this.value;
	}

	async update(value: PersistedState): Promise<void> {
		this.value = value;
	}
}

export class FakeSettings implements SettingsReader {
	private readonly emitter = new Emitter<void>();
	readonly onDidChange = this.emitter.event;

	constructor(private readonly values: Record<string, unknown> = {}) {}

	get<T>(key: string, fallback: T): T {
		return (this.values[key] as T) ?? fallback;
	}

	set(key: string, value: unknown): void {
		this.values[key] = value;
		this.emitter.fire();
	}
}

export class FakeWorkspace implements WorkspaceReader {
	constructor(readonly rootPaths: readonly string[] = []) {}
}

export class FakeFileSystem implements FileSystem {
	constructor(private readonly files: Record<string, string> = {}) {}

	async exists(path: string): Promise<boolean> {
		return path in this.files;
	}

	async readFile(path: string): Promise<string> {
		return this.files[path] ?? "";
	}

	join(...segments: string[]): string {
		return segments.join("/");
	}
}

export class FakeLanguageModel implements LanguageModelClient {
	private readonly emitter = new Emitter<boolean>();
	readonly onDidChangeAvailability = this.emitter.event;
	readonly prompts: string[] = [];

	available = true;
	answer = "improved message";
	failure?: Error;

	async complete(prompt: string): Promise<string> {
		this.prompts.push(prompt);
		if (this.failure) {
			throw this.failure;
		}
		return this.answer;
	}

	cancel(): void {}

	setAvailable(available: boolean): void {
		this.available = available;
		this.emitter.fire(available);
	}
}

export const silentLogger = {
	info: () => {},
	warn: () => {},
	error: () => {},
};
