import * as assert from "assert";

import { canStop, isActive, isBusy, nextServerStatus } from "../../core/server/status";

describe("server status machine", () => {
	it("walks the happy path", () => {
		assert.strictEqual(nextServerStatus("stopped", "start"), "starting");
		assert.strictEqual(nextServerStatus("starting", "started"), "running");
		assert.strictEqual(nextServerStatus("running", "stop"), "stopping");
		assert.strictEqual(nextServerStatus("stopping", "exited"), "stopped");
	});

	it("treats a terminal that closed as a stop", () => {
		assert.strictEqual(nextServerStatus("running", "exited"), "stopped");
	});

	it("ignores events that do not apply", () => {
		assert.strictEqual(nextServerStatus("stopped", "exited"), undefined);
		assert.strictEqual(nextServerStatus("stopped", "started"), undefined);
	});

	it("allows recovering from a failure by starting again", () => {
		assert.strictEqual(nextServerStatus("starting", "failed"), "failed");
		assert.strictEqual(nextServerStatus("failed", "start"), "starting");
	});

	it("classifies states for the UI", () => {
		assert.ok(isBusy("starting") && isBusy("stopping"));
		assert.ok(!isBusy("running"));
		assert.ok(canStop("running") && canStop("starting"));
		assert.ok(!canStop("stopped"));
		assert.ok(isActive("stopping") && !isActive("failed"));
	});
});
