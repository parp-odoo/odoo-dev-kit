import { promises as fs } from "fs";
import * as path from "path";

import { FileSystem } from "../../core/ports";

/** `node:fs` implementation of {@link FileSystem}. */
export class NodeFileSystem implements FileSystem {
	async exists(target: string): Promise<boolean> {
		try {
			await fs.access(target);
			return true;
		} catch {
			return false;
		}
	}

	async readFile(target: string): Promise<string> {
		return fs.readFile(target, "utf8");
	}

	join(...segments: string[]): string {
		return path.join(...segments);
	}
}
