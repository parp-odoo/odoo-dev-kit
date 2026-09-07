import {
	WebviewEvent,
	WebviewRequest,
	isWebviewRequest,
	toProjectSnapshot,
} from "./protocol";
import { Disposable, disposeAll } from "../shared/events";
import { DEFAULT_ENABLED_CLI_OPTIONS, ODOO_CLI_OPTIONS } from "../core/odoo/cliOptions";
import { Services } from "../app/Services";
import { ConfigurationError, toErrorMessage } from "../shared/errors";

/** The bit of the VS Code webview the controller actually needs. */
export interface WebviewMessagePort {
	postMessage(message: WebviewEvent): Thenable<boolean>;
}

/**
 * Translates sidebar requests into feature service calls, and service events
 * into sidebar events.
 *
 * This is the only place that knows both vocabularies. Feature services never
 * post webview messages, and the view provider never calls a feature service.
 */
export class WebviewController implements Disposable {
	private readonly disposables: Disposable[] = [];
	/** Requests are handled one at a time, in the order the sidebar sent them. */
	private queue: Promise<void> = Promise.resolve();

	constructor(
		private readonly services: Services,
		private readonly port: WebviewMessagePort,
	) {
		const { project, server, git, ai } = services;

		this.disposables.push(
			server.onDidChangeStatus(snapshot =>
				this.post({ type: "server.statusChanged", server: snapshot }),
			),
			project.onDidChangeProject(() => this.post(this.projectEvent())),
			git.onDidChangeBusy(busy => this.post({ type: "git.busyChanged", busy })),
			git.onDidChangeHistory(state => this.post({ type: "state.changed", state })),
			ai.onDidChangeAvailability(available =>
				this.post({ type: "ai.availabilityChanged", available }),
			),
		);
	}

	/**
	 * Entry point for every message the sidebar sends.
	 *
	 * Requests are queued: `state.persist` must land before the `server.start`
	 * that follows it, or the server would run against stale configuration.
	 */
	handle(raw: unknown): Promise<void> {
		this.queue = this.queue.then(() => this.handleOne(raw));
		return this.queue;
	}

	private async handleOne(raw: unknown): Promise<void> {
		if (!isWebviewRequest(raw)) {
			this.services.logger.warn("Ignored unknown webview message", raw);
			return;
		}

		try {
			await this.dispatch(raw);
		} catch (error) {
			const message = toErrorMessage(error);
			this.services.logger.error(`Webview request "${raw.type}" failed`, error);
			// Misconfiguration is the user's to fix, not a crash: warn, don't alarm.
			this.services.notifier.notify(
				error instanceof ConfigurationError ? "warning" : "error",
				message,
			);
		}
	}

	dispose(): void {
		disposeAll(this.disposables);
	}

	private async dispatch(request: WebviewRequest): Promise<void> {
		const { state, project, server, database, tests, git, ai, notifier } = this.services;

		switch (request.type) {
			case "webview.ready":
				await project.refresh();
				this.post({
					type: "app.init",
					state: state.get(),
					cliOptions: ODOO_CLI_OPTIONS,
					defaultCliOptions: DEFAULT_ENABLED_CLI_OPTIONS,
					project: this.snapshot(),
					server: server.status,
					copilotAvailable: ai.available,
				});
				return;

			case "state.persist":
				await state.replace(request.state ?? {});
				// The project is derived from this state, so keep it in step.
				await project.refresh();
				return;

			case "project.refresh":
				await project.refresh({ force: true });
				this.post(this.projectEvent());
				return;

			case "server.start":
				await server.start({ runMode: request.runMode ?? "update" });
				return;

			case "server.stop":
				server.stop();
				return;

			case "server.restart":
				await server.restart();
				return;

			case "database.initialize":
				await database.initialize();
				return;

			case "database.resolveName":
				await this.resolveDatabaseName(request.requestId, request.path);
				return;

			case "tests.run":
				await tests.run(request.testing ?? {});
				return;

			case "git.run": {
				await git.run({
					action: request.action,
					branch: request.branch,
					commitMessage: request.commitMessage,
				});
				// A checkout can change the Odoo version, and with it the database.
				await project.refresh({ force: true });
				this.post({ type: "git.currentBranch", branch: await git.currentBranch() });
				return;
			}

			case "git.forgetBranch":
				await git.forgetBranch(request.version, request.branch);
				return;

			case "git.currentBranch": {
				const branch = await git.currentBranch();
				this.post({ type: "git.currentBranch", branch });
				return;
			}

			case "ai.improveCommit":
				await this.improveCommit(request.text);
				return;

			case "ui.notify":
				notifier.notify(request.level, request.message);
				return;
		}
	}

	private async resolveDatabaseName(requestId: number, path: string): Promise<void> {
		try {
			const resolved = await this.services.database.resolveNameFromRepository(path);
			this.post({ type: "database.nameResolved", requestId, ...resolved });
		} catch (error) {
			this.post({
				type: "database.nameResolved",
				requestId,
				error: toErrorMessage(error, "Could not detect branch name."),
			});
		}
	}

	private async improveCommit(text: string): Promise<void> {
		try {
			const improved = await this.services.ai.improveCommitMessage(text);
			this.post({ type: "ai.commitImproved", text: improved });
		} catch (error) {
			this.post({
				type: "ai.commitFailed",
				message: toErrorMessage(error, "Failed to improve commit message."),
			});
		}
	}

	private snapshot() {
		return toProjectSnapshot(this.services.project.current, this.services.project.isRunnable);
	}

	private projectEvent(): WebviewEvent {
		return { type: "project.changed", project: this.snapshot() };
	}

	private post(event: WebviewEvent): void {
		void this.port.postMessage(event);
	}
}
