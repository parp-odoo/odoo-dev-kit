import { defineConfig } from "@vscode/test-cli";

// Integration tests run inside a real VS Code instance (`npm run test:integration`).
// Everything that does not need the editor lives in `src/test/unit` and runs
// under plain mocha via `npm test`.
export default defineConfig({
	files: "out/test/integration/**/*.test.js",
	mocha: { ui: "bdd", timeout: 60000 },
});
