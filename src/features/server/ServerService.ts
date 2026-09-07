import {
	INITIAL_SERVER_STATUS,
	ServerLifecycleEvent,
	ServerStatusSnapshot,
	canStop,
	isActive,
	nextServerStatus,
} from "../../core/server/status";
import { Disposable, Emitter, disposeAll } from "../../shared/events";
import { OdooCommand, RunMode, RunParameters } from "../../core/odoo/command";
import { PortInspector, TerminalRunner } from "../../core/ports";
import { ConfigurationError } from "../../shared/errors";
import { ProjectService } from "../project/ProjectService";
import { WorkspaceStateService } from "../state/WorkspaceStateService";
import { mergeEnabledCliOptions } from "../../core/odoo/cliOptions";
import { validateRunConfiguration } from "../../core/odoo/validation";

export interface StartServerOptions {
	readonly runMode?: RunMode;
	/** Overrides the parameters persisted by the sidebar. */
	readonly parameters?: RunParameters;
}

/**
 * Owns the Odoo server lifecycle.
 *
 * It knows nothing about webviews or VS Code commands: it builds a command from
 * the project, hands it to a terminal, and publishes an explicit status.
 */
export class ServerService implements Disposable {
	private snapshot: ServerStatusSnapshot = INITIAL_SERVER_STATUS;
	private readonly statusEmitter = new Emitter<ServerStatusSnapshot>();
	private readonly disposables: Disposable[] = [];

	readonly onDidChangeStatus = this.statusEmitter.event;

	constructor(
		private readonly project: ProjectService,
		private readonly state: WorkspaceStateService,
		private readonly terminals: TerminalRunner,
		private readonly ports: PortInspector,
	) {
		this.disposables.push(
			this.terminals.onDidCloseTerminal(kind => {
				if (kind === "server") {
					this.transition("exited");
				}
			}),
			this.terminals.onDidEndExecution(execution => {
				if (execution.kind === "server") {
					this.transition("exited");
				}
			}),
			this.statusEmitter,
		);
	}

	get status(): ServerStatusSnapshot {
		return this.snapshot;
	}

	/** The command a `start` would run, for previewing or copying. */
	buildRunCommand(options: StartServerOptions = {}): OdooCommand {
		const parameters = options.parameters ?? this.parameters();
		return this.project.commands.run({
			parameters,
			enabledCliOptions: this.enabledCliOptions(),
			runMode: options.runMode ?? "update",
		});
	}

	/**
	 * Starts the server, freeing its HTTP port first.
	 *
	 * @throws {ConfigurationError} when the project cannot produce a command.
	 */
	async start(options: StartServerOptions = {}): Promise<OdooCommand> {
		const parameters = options.parameters ?? this.parameters();
		const errors = validateRunConfiguration(this.project.current, parameters);
		if (errors.length) {
			this.fail(errors.join(" "));
			throw new ConfigurationError(`Cannot run server: ${errors.join(" ")}`);
		}

		const command = this.buildRunCommand({ ...options, parameters });
		if (!command.line.trim()) {
			this.fail("No command to run. Configure options first.");
			throw new ConfigurationError("No command to run. Configure options first.");
		}

		this.transition("start", { message: command.description });
		if (command.port) {
			await this.ports.killListeners(command.port);
		}
		this.terminals.execute("server", command.line, { show: true });
		this.transition("started", {
			database: asString(parameters.database),
			message: command.description,
		});

		return command;
	}

	/** Interrupts the running server; the terminal event confirms it stopped. */
	stop(): void {
		if (!canStop(this.snapshot.status)) {
			this.transition("exited");
			return;
		}
		this.transition("stop");
		this.terminals.interrupt("server");
		// Terminals without shell integration never report completion, so treat
		// the interrupt itself as the stop signal.
		this.transition("exited");
	}

	async restart(options: StartServerOptions = {}): Promise<OdooCommand> {
		if (isActive(this.snapshot.status)) {
			this.stop();
		}
		return this.start(options);
	}

	/** Parameters the sidebar persisted, with the auto-detected database filled in. */
	parameters(): RunParameters {
		const params = { ...(this.state.get().params ?? {}) } as RunParameters;
		if (!asString(params.database) && this.project.current.defaultDatabase) {
			params.database = this.project.current.defaultDatabase;
		}
		return params;
	}

	enabledCliOptions() {
		return mergeEnabledCliOptions(this.state.get().config?.cliOptions ?? {});
	}

	dispose(): void {
		disposeAll(this.disposables);
	}

	private fail(message: string): void {
		this.transition("failed", { message });
	}

	private transition(
		event: ServerLifecycleEvent,
		extra: Omit<ServerStatusSnapshot, "status"> = {},
	): void {
		const status = nextServerStatus(this.snapshot.status, event);
		if (!status) {
			return;
		}
		this.snapshot = { status, ...extra };
		this.statusEmitter.fire(this.snapshot);
	}
}

function asString(value: unknown): string {
	return String(value ?? "").trim();
}
