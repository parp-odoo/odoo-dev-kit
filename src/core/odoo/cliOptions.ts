/**
 * Catalog of the odoo-bin CLI options exposed by the extension.
 *
 * This is the single source of truth: the extension host builds commands from
 * it, and it is shipped to the webview in the `app.init` event so the sidebar
 * never has to keep its own copy.
 */

export type OdooCliOptionType = "text" | "number" | "boolean" | "list";

export interface OdooCliOption {
	/** The odoo-bin flag, e.g. `-d` or `--addons-path`. */
	readonly key: string;
	/** Stable identifier used as the key in the user's parameter map. */
	readonly name: string;
	readonly type: OdooCliOptionType;
	readonly description: string;
}

export interface OdooCliOptionGroup {
	readonly groupName: string;
	readonly description: string;
	readonly options: readonly OdooCliOption[];
}

/** Which option of which group the user has switched on in the sidebar. */
export type EnabledCliOptions = Record<string, Record<string, boolean>>;

/** Options that are always on for a fresh installation. */
export const DEFAULT_ENABLED_CLI_OPTIONS: EnabledCliOptions = {
	Server: { database: true, init: true, update: true },
	Developer: { dev: true },
	"Demo Data": { "with-demo": true, "without-demo": true },
};

export const ODOO_CLI_OPTIONS: readonly OdooCliOptionGroup[] = 
[
	{
		"groupName": "Server",
		"description": "Run the Odoo server",
		"options": [
			{
				"key": "-d",
				"name": "database",
				"type": "text",
				"description": "Database(s) used when installing or updating modules."
			},
			{
				"key": "-i",
				"name": "init",
				"type": "list",
				"description": "Modules to install before running the server."
			},
			{
				"key": "-u",
				"name": "update",
				"type": "list",
				"description": "Modules to update before running the server."
			},
			{
				"key": "--reinit",
				"name": "reinit",
				"type": "list",
				"description": "Modules to reinitialize before starting the server."
			},
			{
				"key": "-D",
				"name": "data-dir",
				"type": "text",
				"description": "Directory where Odoo stores data."
			},
			{
				"key": "-c",
				"name": "config",
				"type": "text",
				"description": "Path to configuration file."
			},
			{
				"key": "-s",
				"name": "save",
				"type": "boolean",
				"description": "Save server configuration to config file."
			},
			{
				"key": "--stop-after-init",
				"name": "stop-after-init",
				"type": "boolean",
				"description": "Stop server after initialization."
			},
			{
				"key": "--pidfile",
				"name": "pidfile",
				"type": "text",
				"description": "Path to file where server PID is stored."
			}
		]
	},
	{
		"groupName": "Developer",
		"description": "Developer features",
		"options": [
			{
				"key": "--dev",
				"name": "dev",
				"type": "list",
				"description": "Enable developer features (xml,reload,qweb,...)."
			},
			{
				"key": "-p",
				"name": "http-port",
				"type": "number",
				"description": "HTTP port."
			},
			{
				"key": "--proxy-mode",
				"name": "proxy-mode",
				"type": "boolean",
				"description": "Enable proxy mode."
			},
			{
				"key": "--limit-time-real",
				"name": "limit-time-real",
				"type": "number",
				"description": "Real time limit per request."
			}
		]
	},
	{
		"groupName": "Database",
		"description": "Database configuration",
		"options": [
			{
				"key": "--db-filter",
				"name": "db-filter",
				"type": "text",
				"description": "Regex filter limiting database visibility."
			},
			{
				"key": "--db-template",
				"name": "db-template",
				"type": "text",
				"description": "Template used when creating new databases."
			},
			{
				"key": "--db_sslmode",
				"name": "db_sslmode",
				"type": "text",
				"description": "PostgreSQL SSL mode."
			},
			{
				"key": "--no-database-list",
				"name": "no-database-list",
				"type": "boolean",
				"description": "Disable listing of databases."
			},
			{
				"key": "--pg_path",
				"name": "pg_path",
				"type": "text",
				"description": "Path to PostgreSQL binaries."
			}
		]
	},
	{
		"groupName": "Demo Data",
		"description": "Demo data configuration",
		"options": [
			{
				"key": "--with-demo",
				"name": "with-demo",
				"type": "boolean",
				"description": "Install demo data in new databases."
			},
			{
				"key": "--without-demo",
				"name": "without-demo",
				"type": "boolean",
				"description": "Disable demo data installation."
			},
			{
				"key": "--skip-auto-install",
				"name": "skip-auto-install",
				"type": "boolean",
				"description": "Skip auto-installing modules."
			}
		]
	},
	{
		"groupName": "HTTP",
		"description": "HTTP server configuration",
		"options": [
			{
				"key": "--no-http",
				"name": "no-http",
				"type": "boolean",
				"description": "Disable HTTP server."
			},
			{
				"key": "--http-interface",
				"name": "http-interface",
				"type": "text",
				"description": "HTTP interface address."
			},
			{
				"key": "--proxy-mode",
				"name": "proxy-mode",
				"type": "boolean",
				"description": "Enable proxy mode."
			},
			{
				"key": "--x-sendfile",
				"name": "x-sendfile",
				"type": "boolean",
				"description": "Use X-Sendfile header."
			}
		]
	},
	{
		"groupName": "Multiprocessing",
		"description": "Workers and performance tuning",
		"options": [
			{
				"key": "--workers",
				"name": "workers",
				"type": "number",
				"description": "Number of HTTP workers."
			},
			{
				"key": "--limit-request",
				"name": "limit-request",
				"type": "number",
				"description": "Maximum requests per worker."
			},
			{
				"key": "--limit-memory-soft",
				"name": "limit-memory-soft",
				"type": "number",
				"description": "Soft memory limit per worker."
			},
			{
				"key": "--limit-memory-hard",
				"name": "limit-memory-hard",
				"type": "number",
				"description": "Hard memory limit per worker."
			},
			{
				"key": "--limit-time-cpu",
				"name": "limit-time-cpu",
				"type": "number",
				"description": "CPU time limit per request."
			},
			{
				"key": "--max-cron-threads",
				"name": "max-cron-threads",
				"type": "number",
				"description": "Number of cron threads."
			},
			{
				"key": "--limit-time-worker-cron",
				"name": "limit-time-worker-cron",
				"type": "number",
				"description": "Cron worker time limit."
			}
		]
	}
];

/** Merges user-enabled options on top of the defaults, without mutating either. */
export function mergeEnabledCliOptions(enabled: EnabledCliOptions = {}): EnabledCliOptions {
	const merged: EnabledCliOptions = {};

	for (const [groupName, options] of Object.entries(enabled ?? {})) {
		merged[groupName] = { ...(options ?? {}) };
	}

	for (const [groupName, defaults] of Object.entries(DEFAULT_ENABLED_CLI_OPTIONS)) {
		merged[groupName] = { ...defaults, ...(merged[groupName] ?? {}) };
	}

	return merged;
}

/** Flattens the catalog down to the options the user actually enabled. */
export function listEnabledOptions(
	enabled: EnabledCliOptions = {},
	catalog: readonly OdooCliOptionGroup[] = ODOO_CLI_OPTIONS,
): OdooCliOption[] {
	return catalog.flatMap(group => {
		const groupState = enabled[group.groupName] ?? {};
		return group.options.filter(option => groupState[option.name]);
	});
}

/** Looks an option up by its `name` across every group. */
export function findCliOption(
	name: string,
	catalog: readonly OdooCliOptionGroup[] = ODOO_CLI_OPTIONS,
): OdooCliOption | undefined {
	for (const group of catalog) {
		const option = group.options.find(candidate => candidate.name === name);
		if (option) {
			return option;
		}
	}
	return undefined;
}
