import { OdooCommand } from "../../core/odoo/command";
import { PortInspector, TerminalRunner } from "../../core/ports";
import { ConfigurationError } from "../../shared/errors";
import { ProjectService } from "../project/ProjectService";
import { ServerService } from "../server/ServerService";
import { TestingConfig, defaultTestingConfig } from "../../shared/types";
import { WorkspaceStateService } from "../state/WorkspaceStateService";
import { addonsPathArgument } from "../../core/odoo/project";
import { trimmed } from "../../shared/utils/text";
import { validateTestConfiguration } from "../../core/odoo/validation";

/** Runs `--test-enable` sessions in their own terminal. */
export class TestService {
	constructor(
		private readonly project: ProjectService,
		private readonly server: ServerService,
		private readonly state: WorkspaceStateService,
		private readonly terminals: TerminalRunner,
		private readonly ports: PortInspector,
	) {}

	/**
	 * Test settings from the sidebar, falling back to the server's HTTP port so
	 * a user who only set `-p` once does not have to repeat it.
	 */
	configuration(overrides: Partial<TestingConfig> = {}): TestingConfig {
		const persisted = { ...defaultTestingConfig(), ...(this.state.get().testing ?? {}) };
		const merged = { ...persisted, ...overrides };
		return {
			testTags: trimmed(merged.testTags),
			port: trimmed(merged.port) || trimmed(this.server.parameters()["http-port"]),
		};
	}

	buildCommand(overrides: Partial<TestingConfig> = {}): OdooCommand {
		const testing = this.configuration(overrides);
		return this.project.commands.test({
			database: trimmed(this.server.parameters().database),
			testTags: testing.testTags,
			port: testing.port,
			addonsPath: this.addonsPath(),
		});
	}

	/** @throws {ConfigurationError} when the test configuration is incomplete. */
	async run(overrides: Partial<TestingConfig> = {}): Promise<OdooCommand> {
		const testing = this.configuration(overrides);
		const errors = validateTestConfiguration({
			database: trimmed(this.server.parameters().database),
			testTags: testing.testTags,
			port: testing.port,
			addonsPath: this.addonsPath(),
		});
		if (errors.length) {
			throw new ConfigurationError(`Cannot run tests: ${errors.join(" ")}`);
		}

		const command = this.buildCommand(testing);
		if (!command.line.trim()) {
			throw new ConfigurationError("No test command to run. Configure test options first.");
		}

		if (command.port) {
			await this.ports.killListeners(command.port);
		}
		this.terminals.execute("tests", command.line, { show: true });
		return command;
	}

	private addonsPath(): string {
		const override = trimmed(this.server.parameters()["addons-path"]);
		return override || addonsPathArgument(this.project.current);
	}
}
