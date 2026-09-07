import * as vscode from "vscode";

import { WorkspaceReader } from "../../core/ports";

/** Exposes the open workspace folders as plain paths. */
export class VscodeWorkspace implements WorkspaceReader {
	get rootPaths(): readonly string[] {
		return (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.fsPath);
	}
}
