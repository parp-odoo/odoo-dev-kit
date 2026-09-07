import * as assert from "assert";
import * as vscode from "vscode";

import { COMMAND_IDS } from "../../commands";

const EXTENSION_ID = "ParthPatel.odoo-dev-kit";

describe("extension activation", () => {
	it("activates and registers every contributed command", async () => {
		const extension = vscode.extensions.getExtension(EXTENSION_ID);
		assert.ok(extension, "extension is installed");

		await extension.activate();

		const registered = await vscode.commands.getCommands(true);
		for (const id of Object.values(COMMAND_IDS)) {
			assert.ok(registered.includes(id), `${id} is registered`);
		}
	});
});
