import * as assert from "assert";

import { FakeProcessRunner } from "./fakes";
import { SystemPortInspector, normalizePort } from "../../infrastructure/process/SystemPortInspector";

describe("SystemPortInspector", () => {
	it("only accepts numeric ports", () => {
		assert.strictEqual(normalizePort("8069"), "8069");
		assert.strictEqual(normalizePort(" 8069 "), "8069");
		assert.strictEqual(normalizePort("80a"), "");
		assert.strictEqual(normalizePort(undefined), "");
	});

	it("reads pids from lsof on unix", async () => {
		const processes = new FakeProcessRunner().respondTo("lsof", { stdout: "123\n456\n123\n" });
		const inspector = new SystemPortInspector(processes, "linux");

		assert.deepStrictEqual(await inspector.findListeners("8069"), [123, 456]);
	});

	it("falls back to fuser when lsof is unavailable", async () => {
		const processes = new FakeProcessRunner()
			.respondTo("lsof", { exitCode: 1 })
			.respondTo("fuser", { stdout: "789 " });
		const inspector = new SystemPortInspector(processes, "linux");

		assert.deepStrictEqual(await inspector.findListeners("8069"), [789]);
	});

	it("parses listening entries from netstat on windows", async () => {
		const processes = new FakeProcessRunner().respondTo("netstat", {
			stdout: [
				"  Proto  Local Address    Foreign Address  State      PID",
				"  TCP    0.0.0.0:8069     0.0.0.0:0        LISTENING  4242",
				"  TCP    0.0.0.0:8070     0.0.0.0:0        LISTENING  111",
				"  TCP    0.0.0.0:8069     0.0.0.0:0        TIME_WAIT  999",
			].join("\n"),
		});
		const inspector = new SystemPortInspector(processes, "win32");

		assert.deepStrictEqual(await inspector.findListeners("8069"), [4242]);
	});

	it("returns nothing for a port that is not a number", async () => {
		const inspector = new SystemPortInspector(new FakeProcessRunner(), "linux");
		assert.deepStrictEqual(await inspector.findListeners("nope"), []);
	});
});
