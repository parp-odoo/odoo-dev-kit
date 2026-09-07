import {
	EnabledCliOptions,
	ODOO_CLI_OPTIONS,
	OdooCliOption,
	OdooCliOptionGroup,
	listEnabledOptions,
} from "./cliOptions";
import { OdooProject, addonsPathArgument } from "./project";
import { quoteArgument, splitList, trimmed } from "../../shared/utils/text";

/**
 * The single place where Odoo shell commands are constructed.
 *
 * Nothing else in the extension — not the sidebar, not the terminal adapter,
 * not the VS Code commands — assembles an odoo-bin invocation by hand. Features
 * ask the factory for an {@link OdooCommand} and hand it to an executor.
 */

export type OdooCommandKind =
	| "server.run"
	| "server.test"
	| "server.shell"
	| "database.drop";

export interface OdooCommand {
	readonly kind: OdooCommandKind;
	/** Full shell command line, ready for a terminal. */
	readonly line: string;
	/** Short human readable label, used in notifications and logs. */
	readonly description: string;
	/** Port the command will listen on, when it is known. */
	readonly port?: string;
}

/** Values the user typed for the enabled CLI options, keyed by option name. */
export type RunParameters = Record<string, string | number | boolean | undefined>;

/** `-i` installs modules, `-u` updates them. */
export type RunMode = "init" | "update";

export interface RunCommandOptions {
	readonly parameters?: RunParameters;
	readonly enabledCliOptions?: EnabledCliOptions;
	readonly runMode?: RunMode;
}

export interface TestCommandOptions {
	readonly database: string;
	readonly testTags: string;
	readonly port: string;
	readonly addonsPath?: string;
}

export interface ShellCommandOptions {
	readonly database: string;
}

export interface UpgradeCommandOptions {
	readonly database: string;
	readonly modules: readonly string[];
	readonly port?: string;
}

const ADDONS_PATH_FLAG = "--addons-path";
/** Handled explicitly so run mode decides between `-i` and `-u`. */
const MANUALLY_HANDLED_OPTIONS = new Set(["addons-path", "init", "update"]);

function isEmptyValue(value: unknown): boolean {
	return value === undefined || value === null || value === "";
}

export class OdooCommandFactory {
	constructor(
		private readonly project: OdooProject,
		private readonly catalog: readonly OdooCliOptionGroup[] = ODOO_CLI_OPTIONS,
	) {}

	/**
	 * `source <venv>/bin/activate && python odoo-bin`, `<python> odoo-bin`, or
	 * plain `odoo-bin`, depending on how the environment is configured.
	 */
	baseParts(): string[] {
		const { venvActivate, pythonPath, odooBin } = this.project;
		const binary = quoteArgument(trimmed(odooBin) || "odoo-bin");

		if (venvActivate) {
			return [`source ${quoteArgument(venvActivate)} && python`, binary];
		}
		if (pythonPath) {
			return [quoteArgument(pythonPath), binary];
		}
		return [binary];
	}

	/** Everything after `odoo-bin` for a server run. */
	runArguments(options: RunCommandOptions = {}): string[] {
		const parameters = options.parameters ?? {};
		const runMode = options.runMode ?? "update";
		const enabled = listEnabledOptions(options.enabledCliOptions ?? {}, this.catalog);
		const args: string[] = [];

		for (const option of enabled) {
			if (MANUALLY_HANDLED_OPTIONS.has(option.name)) {
				continue;
			}
			args.push(...this.argumentsFor(option, parameters[option.name]));
		}

		args.push(...this.moduleArguments(enabled, parameters, runMode));

		const addonsPath = this.resolveAddonsPath(parameters);
		if (addonsPath) {
			args.push(ADDONS_PATH_FLAG, quoteArgument(addonsPath));
		}

		return args;
	}

	run(options: RunCommandOptions = {}): OdooCommand {
		const line = [...this.baseParts(), ...this.runArguments(options)].join(" ");
		return {
			kind: "server.run",
			line,
			description: options.runMode === "init" ? "Initialize database" : "Run Odoo server",
			port: this.resolvePort(options.parameters ?? {}),
		};
	}

	test(options: TestCommandOptions): OdooCommand {
		const args: string[] = [];
		const addonsPath = trimmed(options.addonsPath) || addonsPathArgument(this.project);
		const database = trimmed(options.database);
		const testTags = trimmed(options.testTags);
		const port = trimmed(options.port);

		if (addonsPath) {
			args.push(ADDONS_PATH_FLAG, quoteArgument(addonsPath));
		}
		if (database) {
			args.push("-d", quoteArgument(database));
		}
		if (port) {
			args.push("-p", quoteArgument(port));
		}
		args.push("--test-enable");
		if (testTags) {
			args.push("--test-tags", quoteArgument(testTags));
		}

		return {
			kind: "server.test",
			line: [...this.baseParts(), ...args].join(" "),
			description: "Run Odoo tests",
			port: port || undefined,
		};
	}

	shell(options: ShellCommandOptions): OdooCommand {
		const args = ["shell"];
		const addonsPath = addonsPathArgument(this.project);
		const database = trimmed(options.database);

		if (database) {
			args.push("-d", quoteArgument(database));
		}
		if (addonsPath) {
			args.push(ADDONS_PATH_FLAG, quoteArgument(addonsPath));
		}

		return {
			kind: "server.shell",
			line: [...this.baseParts(), ...args].join(" "),
			description: "Open Odoo shell",
		};
	}

	/** A server run restricted to `-u <modules>` for the given database. */
	upgradeModules(options: UpgradeCommandOptions): OdooCommand {
		const modules = options.modules.map(trimmed).filter(Boolean);
		const parameters: RunParameters = {
			database: options.database,
			update: modules.join(","),
		};
		if (options.port) {
			parameters["http-port"] = options.port;
		}

		const command = this.run({
			parameters,
			enabledCliOptions: { Server: { database: true, update: true } },
			runMode: "update",
		});

		return {
			...command,
			description: `Upgrade ${modules.join(", ") || "modules"}`,
		};
	}

	dropDatabase(database: string): OdooCommand | undefined {
		const name = trimmed(database);
		if (!name) {
			return undefined;
		}
		return {
			kind: "database.drop",
			line: `dropdb ${quoteArgument(name)}`,
			description: `Drop database ${name}`,
		};
	}

	/** `--addons-path` override typed by the user, else the project's own list. */
	resolveAddonsPath(parameters: RunParameters = {}): string {
		return trimmed(parameters[ADDONS_PATH_FLAG.slice(2)]) || addonsPathArgument(this.project);
	}

	/** The HTTP port the run will bind, used to free it before starting. */
	resolvePort(parameters: RunParameters = {}): string | undefined {
		return trimmed(parameters["http-port"]) || undefined;
	}

	private argumentsFor(option: OdooCliOption, value: unknown): string[] {
		if (option.type === "boolean") {
			return value === true ? [option.key] : [];
		}
		if (isEmptyValue(value)) {
			return [];
		}
		return [option.key, quoteArgument(value as string | number)];
	}

	private moduleArguments(
		enabled: readonly OdooCliOption[],
		parameters: RunParameters,
		runMode: RunMode,
	): string[] {
		const wanted = runMode === "init" ? "init" : "update";
		const option = enabled.find(candidate => candidate.name === wanted);
		if (!option) {
			return [];
		}
		const value = parameters[option.name];
		if (isEmptyValue(value)) {
			return [];
		}
		return [option.key, quoteArgument(value as string | number)];
	}
}

/** Parses a user supplied module list (`sale, account` or `sale account`). */
export function parseModuleList(value: unknown): string[] {
	return splitList(value);
}
