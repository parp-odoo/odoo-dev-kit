import { OdooCommand, parseModuleList } from "../../core/odoo/command";
import { ConfigurationError } from "../../shared/errors";
import { ProjectService } from "../project/ProjectService";
import { ServerService } from "../server/ServerService";
import { trimmed } from "../../shared/utils/text";

/**
 * Module install/upgrade operations.
 *
 * This is the class the "Upgrade this Odoo module" feature grows in: it reuses
 * the command factory and the server lifecycle instead of assembling its own
 * terminal command.
 */
export class ModuleService {
	constructor(
		private readonly project: ProjectService,
		private readonly server: ServerService,
	) {}

	/** Restarts the server with `-u <modules>`. */
	async upgrade(modules: readonly string[], database?: string): Promise<OdooCommand> {
		const names = modules.map(trimmed).filter(Boolean);
		if (!names.length) {
			throw new ConfigurationError("Specify at least one module to upgrade.");
		}

		const db = trimmed(database) || trimmed(this.server.parameters().database);
		if (!db) {
			throw new ConfigurationError("Set a database name before upgrading modules.");
		}

		return this.server.restart({
			runMode: "update",
			parameters: { ...this.server.parameters(), database: db, update: names.join(",") },
		});
	}

	/** Restarts the server with `-u all`. */
	upgradeAll(database?: string): Promise<OdooCommand> {
		return this.upgrade(["all"], database);
	}

	/** Parses free-form user input like `sale, account` into module names. */
	parse(input: unknown): string[] {
		return parseModuleList(input);
	}

	/** The command an upgrade would run, without running it. */
	preview(modules: readonly string[], database: string): OdooCommand {
		return this.project.commands.upgradeModules({ modules: modules.map(trimmed), database });
	}
}
