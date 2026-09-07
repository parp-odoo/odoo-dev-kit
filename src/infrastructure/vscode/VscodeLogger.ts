import * as vscode from "vscode";

import { Disposable } from "../../shared/events";
import { Logger } from "../../core/ports";

/** Writes diagnostics to a dedicated output channel instead of `console.log`. */
export class VscodeLogger implements Logger, Disposable {
	private readonly channel: vscode.OutputChannel;

	constructor(name = "Odoo Dev Kit") {
		this.channel = vscode.window.createOutputChannel(name);
	}

	info(message: string, ...details: unknown[]): void {
		this.write("INFO", message, details);
	}

	warn(message: string, ...details: unknown[]): void {
		this.write("WARN", message, details);
	}

	error(message: string, ...details: unknown[]): void {
		this.write("ERROR", message, details);
	}

	dispose(): void {
		this.channel.dispose();
	}

	private write(level: string, message: string, details: unknown[]): void {
		const suffix = details.length ? ` ${details.map(formatDetail).join(" ")}` : "";
		this.channel.appendLine(`[${new Date().toISOString()}] ${level} ${message}${suffix}`);
	}
}

function formatDetail(detail: unknown): string {
	if (detail instanceof Error) {
		return detail.stack ?? detail.message;
	}
	if (typeof detail === "string") {
		return detail;
	}
	try {
		return JSON.stringify(detail);
	} catch {
		return String(detail);
	}
}
