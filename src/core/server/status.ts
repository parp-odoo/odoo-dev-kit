/**
 * Explicit lifecycle model for the Odoo server.
 *
 * The old code inferred "is the server running?" from whether a terminal object
 * happened to exist, in two places that disagreed with each other. The server
 * now has one state, owned by `ServerService`, and the UI only renders it.
 */

export type ServerStatus = "stopped" | "starting" | "running" | "stopping" | "failed";

/** Things that can happen to a server, from either the user or the terminal. */
export type ServerLifecycleEvent =
	| "start"
	| "started"
	| "stop"
	| "exited"
	| "failed";

export interface ServerStatusSnapshot {
	readonly status: ServerStatus;
	/** Why the server failed, or which command is starting. */
	readonly message?: string;
	/** Database the running server was started against, when known. */
	readonly database?: string;
}

export const INITIAL_SERVER_STATUS: ServerStatusSnapshot = { status: "stopped" };

const TRANSITIONS: Record<ServerStatus, Partial<Record<ServerLifecycleEvent, ServerStatus>>> = {
	stopped: { start: "starting" },
	starting: { started: "running", stop: "stopping", exited: "stopped", failed: "failed" },
	running: { stop: "stopping", exited: "stopped", failed: "failed", start: "starting" },
	stopping: { exited: "stopped", failed: "failed", start: "starting" },
	failed: { start: "starting", exited: "stopped" },
};

/** The state an event leads to, or `undefined` when it does not apply. */
export function nextServerStatus(
	current: ServerStatus,
	event: ServerLifecycleEvent,
): ServerStatus | undefined {
	return TRANSITIONS[current][event];
}

/** True when the server is doing something the user should not interrupt. */
export function isBusy(status: ServerStatus): boolean {
	return status === "starting" || status === "stopping";
}

/** True when a stop request makes sense. */
export function canStop(status: ServerStatus): boolean {
	return status === "running" || status === "starting";
}

/** True when the server occupies a port and a restart has to stop it first. */
export function isActive(status: ServerStatus): boolean {
	return status === "running" || status === "starting" || status === "stopping";
}
