import { OdooCommand } from "../../core/odoo/command";
import { ConfigurationError } from "../../shared/errors";
import { ProjectService } from "../project/ProjectService";
import { ServerService } from "../server/ServerService";
import { TerminalRunner } from "../../core/ports";
import { trimmed } from "../../shared/utils/text";

/** Opens `odoo-bin shell` against the configured database. */
export class ShellService {
	constructor(
		private readonly project: ProjectService,
		private readonly server: ServerService,
		private readonly terminals: TerminalRunner,
	) {}

	/** @throws {ConfigurationError} when no database is configured. */
	open(database?: string): OdooCommand {
		const db = trimmed(database) || trimmed(this.server.parameters().database);
		if (!db) {
			throw new ConfigurationError("Set a database name before opening the Odoo shell.");
		}

		const command = this.project.commands.shell({ database: db });
		this.terminals.execute("shell", command.line, { show: true });
		return command;
	}
}
