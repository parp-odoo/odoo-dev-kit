import { PortInspector, ProcessRunner } from "../../core/ports";

/**
 * Finds the processes listening on a TCP port so a restart can free it.
 *
 * Extracted unchanged from the old `TerminalService`, minus the direct
 * `child_process` and webview coupling.
 */
export class SystemPortInspector implements PortInspector {
	constructor(
		private readonly processes: ProcessRunner,
		private readonly platform: NodeJS.Platform = process.platform,
	) {}

	async findListeners(port: string): Promise<number[]> {
		const normalized = normalizePort(port);
		if (!normalized) {
			return [];
		}
		return this.platform === "win32"
			? this.findOnWindows(normalized)
			: this.findOnUnix(normalized);
	}

	async killListeners(port: string): Promise<number[]> {
		const pids = await this.findListeners(port);
		const killed: number[] = [];
		for (const pid of pids) {
			try {
				process.kill(pid, "SIGKILL");
				killed.push(pid);
			} catch {
				// The process exited between lookup and kill — nothing to do.
			}
		}
		return killed;
	}

	private async findOnUnix(port: string): Promise<number[]> {
		const lsof = await this.processes.run("lsof", ["-ti", `tcp:${port}`]);
		if (lsof.exitCode === 0 && lsof.stdout.trim()) {
			return parsePids(lsof.stdout);
		}
		const fuser = await this.processes.run("fuser", [`${port}/tcp`]);
		return fuser.exitCode === 0 ? parsePids(`${fuser.stdout} ${fuser.stderr}`) : [];
	}

	private async findOnWindows(port: string): Promise<number[]> {
		const result = await this.processes.run("netstat", ["-ano", "-p", "tcp"]);
		if (result.exitCode !== 0) {
			return [];
		}

		const pids = result.stdout
			.split(/\r?\n/)
			.map(line => line.trim())
			.filter(Boolean)
			.map(line => line.split(/\s+/))
			.filter(parts => parts.length >= 5)
			.filter(parts => parts[0].toUpperCase() === "TCP")
			.filter(parts => parts[1].endsWith(`:${port}`))
			.filter(parts => parts[3].toUpperCase() === "LISTENING")
			.map(parts => Number.parseInt(parts[4], 10))
			.filter(isValidPid);

		return [...new Set(pids)];
	}
}

export function normalizePort(port: unknown): string {
	const value = String(port ?? "").trim();
	return /^\d+$/.test(value) ? value : "";
}

function isValidPid(pid: number): boolean {
	return Number.isInteger(pid) && pid > 0;
}

function parsePids(rawOutput: string): number[] {
	return [
		...new Set(
			String(rawOutput ?? "")
				.split(/\s+/)
				.map(value => Number.parseInt(value, 10))
				.filter(isValidPid),
		),
	];
}
