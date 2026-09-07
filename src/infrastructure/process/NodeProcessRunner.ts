import { exec, execFile } from "child_process";

import { ProcessOptions, ProcessResult, ProcessRunner } from "../../core/ports";

/** `child_process` implementation of {@link ProcessRunner}. */
export class NodeProcessRunner implements ProcessRunner {
	run(file: string, args: readonly string[], options: ProcessOptions = {}): Promise<ProcessResult> {
		return new Promise(resolve => {
			execFile(file, [...args], { cwd: options.cwd, encoding: "utf8" }, (error, stdout, stderr) => {
				resolve(toResult(error, stdout, stderr));
			});
		});
	}

	runShell(commandLine: string, options: ProcessOptions = {}): Promise<ProcessResult> {
		return new Promise(resolve => {
			exec(commandLine, { cwd: options.cwd, encoding: "utf8" }, (error, stdout, stderr) => {
				resolve(toResult(error, stdout, stderr));
			});
		});
	}
}

type ExecError = Error & { code?: number | string | null };

function toResult(error: ExecError | null, stdout: string, stderr: string): ProcessResult {
	return {
		stdout: stdout ?? "",
		stderr: stderr || (error ? error.message : ""),
		exitCode: error ? (typeof error.code === "number" ? error.code : 1) : 0,
	};
}
