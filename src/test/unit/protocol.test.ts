import * as assert from "assert";
import * as fs from "fs";
import * as path from "path";

import { WEBVIEW_EVENT_TYPES, WEBVIEW_REQUEST_TYPES, isWebviewRequest } from "../../webview/protocol";

const PROTOCOL_JS = path.resolve(__dirname, "../../../media/protocol.js");

/** Extracts the string values of a `const NAME = { ... }` object literal. */
function readConstantValues(source: string, name: string): string[] {
	const block = source.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\n\\};`));
	assert.ok(block, `${name} not found in media/protocol.js`);
	return [...block[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);
}

describe("webview protocol", () => {
	const source = fs.readFileSync(PROTOCOL_JS, "utf8");

	it("mirrors every request name in the webview", () => {
		assert.deepStrictEqual(
			readConstantValues(source, "REQUEST").sort(),
			[...WEBVIEW_REQUEST_TYPES].sort(),
		);
	});

	it("mirrors every event name in the webview", () => {
		assert.deepStrictEqual(
			readConstantValues(source, "EVENT").sort(),
			[...WEBVIEW_EVENT_TYPES].sort(),
		);
	});

	it("mirrors the server status values", () => {
		assert.deepStrictEqual(readConstantValues(source, "SERVER_STATUS").sort(), [
			"failed",
			"running",
			"starting",
			"stopped",
			"stopping",
		]);
	});

	it("rejects anything that is not a known request", () => {
		assert.strictEqual(isWebviewRequest({ type: "server.start" }), true);
		assert.strictEqual(isWebviewRequest({ command: "runCommand" }), false);
		assert.strictEqual(isWebviewRequest({ type: "server.explode" }), false);
		assert.strictEqual(isWebviewRequest(null), false);
		assert.strictEqual(isWebviewRequest("server.start"), false);
	});
});
