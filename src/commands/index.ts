import * as vscode from "vscode";

import { Services } from "../app/Services";
import { toErrorMessage } from "../shared/errors";

/**
 * Every VS Code command the extension contributes.
 *
 * Each one is a few lines: read what the user typed, call a feature service,
 * report the outcome. The behavior lives in the services, so the same
 * operations are reachable from the sidebar and from the command palette.
 */

export const COMMAND_IDS = {
	startServer: "odoo-dev-kit.startServer",
	stopServer: "odoo-dev-kit.stopServer",
	restartServer: "odoo-dev-kit.restartServer",
	initializeDatabase: "odoo-dev-kit.initializeDatabase",
	upgradeModule: "odoo-dev-kit.upgradeModule",
	runTests: "odoo-dev-kit.runTests",
	openShell: "odoo-dev-kit.openShell",
	refreshProject: "odoo-dev-kit.refreshProject",
} as const;

export function registerCommands(services: Services): vscode.Disposable[] {
	const run = (action: () => unknown | Promise<unknown>) => async () => {
		try {
			await action();
		} catch (error) {
			services.logger.error("Command failed", error);
			services.notifier.error(toErrorMessage(error, "Odoo Dev Kit command failed."));
		}
	};

	return [
		vscode.commands.registerCommand(
			COMMAND_IDS.startServer,
			run(() => services.server.start()),
		),
		vscode.commands.registerCommand(
			COMMAND_IDS.stopServer,
			run(() => services.server.stop()),
		),
		vscode.commands.registerCommand(
			COMMAND_IDS.restartServer,
			run(() => services.server.restart()),
		),
		vscode.commands.registerCommand(
			COMMAND_IDS.initializeDatabase,
			run(() => services.database.initialize()),
		),
		vscode.commands.registerCommand(COMMAND_IDS.upgradeModule, run(() => upgradeModule(services))),
		vscode.commands.registerCommand(
			COMMAND_IDS.runTests,
			run(() => services.tests.run()),
		),
		vscode.commands.registerCommand(
			COMMAND_IDS.openShell,
			run(() => services.shell.open()),
		),
		vscode.commands.registerCommand(COMMAND_IDS.refreshProject, run(() => refreshProject(services))),
	];
}

async function upgradeModule(services: Services): Promise<void> {
	const answer = await services.notifier.prompt({
		title: "Modules to upgrade",
		placeholder: "sale, account",
	});
	if (answer === undefined) {
		return;
	}

	const modules = services.modules.parse(answer);
	if (!modules.length) {
		services.notifier.warn("Specify at least one module to upgrade.");
		return;
	}

	await services.modules.upgrade(modules);
}

async function refreshProject(services: Services): Promise<void> {
	const project = await services.project.refresh();
	services.notifier.info(
		project.root
			? `Odoo project: ${project.root} (${project.source})`
			: "No Odoo project detected. Configure odoo-bin in the sidebar or settings.",
	);
}
