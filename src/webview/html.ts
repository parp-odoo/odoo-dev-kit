import * as vscode from "vscode";

import { getNonce } from "../shared/utils/nonce";

/** Builds the sidebar document, wiring in the Owl runtime and the stylesheets. */
export function getWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
	const nonce = getNonce();
	const asUri = (...segments: string[]) =>
		webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, ...segments));

	const scriptUri = asUri("media", "app.js");
	const owlUri = asUri("lib", "owl.js");
	const styleUri = asUri("media", "vscode.css");
	const codiconsUri = asUri("node_modules", "@vscode/codicons", "dist", "codicon.css");

	return `<!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <meta
                http-equiv="Content-Security-Policy"
                content="
                    default-src 'none';
                    img-src ${webview.cspSource} https:;
                    style-src ${webview.cspSource} 'unsafe-inline';
                    script-src ${webview.cspSource} 'nonce-${nonce}' 'unsafe-eval';
                    font-src ${webview.cspSource};
                "
            />
            <meta name="viewport" content="width=device-width, initial-scale=1.0">

            <link href="${codiconsUri}" rel="stylesheet">
            <link href="${styleUri}" rel="stylesheet">

            <title>Odoo Dev Kit</title>
        </head>
        <body>
            <script nonce="${nonce}" src="${owlUri}"></script>
            <script nonce="${nonce}" type="module" src="${scriptUri}"></script>
        </body>
        </html>
    `;
}
