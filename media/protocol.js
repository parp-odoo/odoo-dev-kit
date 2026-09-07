/**
 * Webview mirror of `src/webview/protocol.ts`.
 *
 * Message names live in exactly two files, and `src/test/unit/protocol.test.ts`
 * fails the build if they ever drift apart.
 */

export const REQUEST = {
	READY: "webview.ready",
	PERSIST_STATE: "state.persist",
	REFRESH_PROJECT: "project.refresh",
	START_SERVER: "server.start",
	STOP_SERVER: "server.stop",
	RESTART_SERVER: "server.restart",
	INITIALIZE_DATABASE: "database.initialize",
	RESOLVE_DATABASE_NAME: "database.resolveName",
	RUN_TESTS: "tests.run",
	GIT_RUN: "git.run",
	GIT_FORGET_BRANCH: "git.forgetBranch",
	GIT_CURRENT_BRANCH: "git.currentBranch",
	IMPROVE_COMMIT: "ai.improveCommit",
	NOTIFY: "ui.notify",
};

export const EVENT = {
	INIT: "app.init",
	STATE_CHANGED: "state.changed",
	PROJECT_CHANGED: "project.changed",
	SERVER_STATUS: "server.statusChanged",
	DATABASE_NAME_RESOLVED: "database.nameResolved",
	GIT_BUSY: "git.busyChanged",
	GIT_CURRENT_BRANCH: "git.currentBranch",
	AI_AVAILABILITY: "ai.availabilityChanged",
	AI_COMMIT_IMPROVED: "ai.commitImproved",
	AI_COMMIT_FAILED: "ai.commitFailed",
};

/** Server lifecycle states, mirroring `src/core/server/status.ts`. */
export const SERVER_STATUS = {
	STOPPED: "stopped",
	STARTING: "starting",
	RUNNING: "running",
	STOPPING: "stopping",
	FAILED: "failed",
};

export function isServerActive(status) {
	return status === SERVER_STATUS.STARTING || status === SERVER_STATUS.RUNNING;
}
