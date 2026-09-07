/** Base class for every error the extension raises on purpose. */
export class OdooDevKitError extends Error {
	constructor(
		message: string,
		readonly cause?: unknown,
	) {
		super(message);
		this.name = new.target.name;
	}
}

/** The user's configuration cannot produce a runnable Odoo command. */
export class ConfigurationError extends OdooDevKitError {}

/** No usable Odoo project could be resolved from settings or the workspace. */
export class ProjectNotFoundError extends OdooDevKitError {}

/** A child process or terminal command failed. */
export class CommandFailedError extends OdooDevKitError {}

/** A git operation failed in a specific repository. */
export class GitOperationError extends OdooDevKitError {
	constructor(
		readonly repositoryPath: string,
		message: string,
		cause?: unknown,
	) {
		super(message, cause);
	}
}

/** Normalizes anything thrown into a readable message. */
export function toErrorMessage(error: unknown, fallback = "Unexpected error."): string {
	if (error instanceof Error) {
		return error.message || fallback;
	}
	if (typeof error === "string" && error.trim()) {
		return error.trim();
	}
	return fallback;
}
