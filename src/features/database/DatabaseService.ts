import { Notifier, ProcessRunner } from "../../core/ports";
import { OdooCommand } from "../../core/odoo/command";
import { ProjectService } from "../project/ProjectService";
import { ServerService } from "../server/ServerService";
import { getDatabaseNameForBranch, getVersionFromBranch } from "../../core/odoo/version";
import { trimmed } from "../../shared/utils/text";

export interface ResolvedDatabaseName {
	readonly branch: string;
	readonly version: string;
	readonly dbName: string;
}

/**
 * Database level operations: naming conventions, dropping, initializing.
 *
 * The webview used to build the `dropdb` command line and hand it to the host
 * to `exec` verbatim; the command now comes from the command factory.
 */
export class DatabaseService {
	constructor(
		private readonly project: ProjectService,
		private readonly server: ServerService,
		private readonly processes: ProcessRunner,
		private readonly notifier: Notifier,
	) {}

	/** Derives the conventional `testdb-<version>` name from a repo's branch. */
	async resolveNameFromRepository(repositoryPath: string): Promise<ResolvedDatabaseName> {
		const path = trimmed(repositoryPath);
		if (!path) {
			throw new Error("Addon path is missing.");
		}

		const result = await this.processes.run("git", ["-C", path, "rev-parse", "--abbrev-ref", "HEAD"]);
		if (result.exitCode !== 0) {
			throw new Error(trimmed(result.stderr) || "Could not detect branch name.");
		}

		const branch = trimmed(result.stdout);
		if (!branch) {
			throw new Error("Could not detect branch name.");
		}

		return {
			branch,
			version: getVersionFromBranch(branch),
			dbName: getDatabaseNameForBranch(branch),
		};
	}

	/** The database the server would run against right now. */
	currentDatabase(): string {
		return trimmed(this.server.parameters().database);
	}

	async drop(database: string = this.currentDatabase()): Promise<void> {
		const command = this.project.commands.dropDatabase(database);
		if (!command) {
			this.notifier.warn("Set a database name first.");
			return;
		}

		const result = await this.processes.runShell(command.line);
		const name = trimmed(database);
		if (result.exitCode !== 0) {
			this.notifier.error(`Drop DB failed: ${trimmed(result.stderr) || "unknown error"}`);
			return;
		}
		if (trimmed(result.stderr)) {
			this.notifier.warn(`Drop DB warning: ${trimmed(result.stderr)}`);
		}
		this.notifier.info(`DB "${name}" dropped successfully.`);
	}

	/** Drops the database, then starts the server in `-i` (install) mode. */
	async initialize(database: string = this.currentDatabase()): Promise<OdooCommand> {
		await this.drop(database);
		return this.server.start({ runMode: "init" });
	}
}
