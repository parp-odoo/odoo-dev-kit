import { EnabledCliOptions, OdooCliOptionGroup } from "../core/odoo/cliOptions";
import { OdooProject } from "../core/odoo/project";
import { PersistedState, TestingConfig } from "../shared/types";
import { RunMode } from "../core/odoo/command";
import { ServerStatusSnapshot } from "../core/server/status";
import { GitAction } from "../features/git/GitService";
import { NotificationLevel } from "../core/ports";

/**
 * The contract between the sidebar and the extension host.
 *
 * Both directions are closed unions discriminated by `type`, replacing the old
 * `{ command?: string; [key: string]: unknown }` bag. `media/protocol.js`
 * mirrors these names for the webview side; a unit test keeps the two in sync.
 */

/** Serializable view of the project, for rendering only. */
export interface ProjectSnapshot {
	readonly root: string;
	readonly odooBin: string;
	readonly pythonPath: string;
	readonly addonsPaths: readonly { name: string; path: string; enabled: boolean }[];
	readonly version?: string;
	readonly source: string;
	readonly runnable: boolean;
}

/* ------------------------------------------------------------------ */
/* Webview -> host                                                     */
/* ------------------------------------------------------------------ */

export type WebviewRequest =
	| { type: "webview.ready" }
	| { type: "state.persist"; state: PersistedState }
	| { type: "project.refresh" }
	| { type: "server.start"; runMode?: RunMode }
	| { type: "server.stop" }
	| { type: "server.restart" }
	| { type: "database.initialize" }
	| { type: "database.resolveName"; requestId: number; path: string }
	| { type: "tests.run"; testing?: Partial<TestingConfig> }
	| { type: "git.run"; action: GitAction; branch?: string; commitMessage?: string }
	| { type: "git.forgetBranch"; version: string; branch: string }
	| { type: "git.currentBranch" }
	| { type: "ai.improveCommit"; text: string }
	| { type: "ui.notify"; level: NotificationLevel; message: string };

export type WebviewRequestType = WebviewRequest["type"];

/** Every request name, in one place, so the webview mirror can be checked. */
export const WEBVIEW_REQUEST_TYPES: readonly WebviewRequestType[] = [
	"webview.ready",
	"state.persist",
	"project.refresh",
	"server.start",
	"server.stop",
	"server.restart",
	"database.initialize",
	"database.resolveName",
	"tests.run",
	"git.run",
	"git.forgetBranch",
	"git.currentBranch",
	"ai.improveCommit",
	"ui.notify",
];

/* ------------------------------------------------------------------ */
/* Host -> webview                                                     */
/* ------------------------------------------------------------------ */

export type WebviewEvent =
	| {
			type: "app.init";
			state: PersistedState;
			cliOptions: readonly OdooCliOptionGroup[];
			defaultCliOptions: EnabledCliOptions;
			project: ProjectSnapshot;
			server: ServerStatusSnapshot;
			copilotAvailable: boolean;
	  }
	| { type: "state.changed"; state: PersistedState; clearBranchInput?: boolean }
	| { type: "project.changed"; project: ProjectSnapshot }
	| { type: "server.statusChanged"; server: ServerStatusSnapshot }
	| {
			type: "database.nameResolved";
			requestId: number;
			dbName?: string;
			branch?: string;
			version?: string;
			error?: string;
	  }
	| { type: "git.busyChanged"; busy: boolean }
	| { type: "git.currentBranch"; branch: string }
	| { type: "ai.availabilityChanged"; available: boolean }
	| { type: "ai.commitImproved"; text: string }
	| { type: "ai.commitFailed"; message: string };

export type WebviewEventType = WebviewEvent["type"];

export const WEBVIEW_EVENT_TYPES: readonly WebviewEventType[] = [
	"app.init",
	"state.changed",
	"project.changed",
	"server.statusChanged",
	"database.nameResolved",
	"git.busyChanged",
	"git.currentBranch",
	"ai.availabilityChanged",
	"ai.commitImproved",
	"ai.commitFailed",
];

/** Narrows an untrusted `postMessage` payload to a known request. */
export function isWebviewRequest(value: unknown): value is WebviewRequest {
	if (typeof value !== "object" || value === null) {
		return false;
	}
	const type = (value as { type?: unknown }).type;
	return (
		typeof type === "string" &&
		(WEBVIEW_REQUEST_TYPES as readonly string[]).includes(type)
	);
}

export function toProjectSnapshot(project: OdooProject, runnable: boolean): ProjectSnapshot {
	return {
		root: project.root,
		odooBin: project.odooBin,
		pythonPath: project.pythonPath,
		addonsPaths: project.addonsPaths.map(addon => ({
			name: addon.name,
			path: addon.path,
			enabled: addon.enabled !== false,
		})),
		version: project.version,
		source: project.source,
		runnable,
	};
}
