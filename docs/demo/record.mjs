import { _electron } from "playwright-core";
// Records docs/demo.gif frames by driving a throwaway VS Code instance.
// Usage: see docs/demo/README.md. Needs `npm i playwright-core` and a display.
const R = process.argv[2], EXT = process.argv[3];
const VENV = process.env.ODOO_VENV, ODOO_BIN = process.env.ODOO_BIN;
const CODE = process.env.CODE_BIN || "/usr/share/code/code";
if (!R || !EXT || !VENV || !ODOO_BIN) { console.error("usage: ODOO_VENV=… ODOO_BIN=… node record.mjs <workdir> <extension-path>"); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({
  executablePath: CODE,
  args: [`${R}/ws`, `--extensionDevelopmentPath=${EXT}`, `--user-data-dir=${R}/udd`, `--extensions-dir=${R}/exts`,
         "--disable-workspace-trust", "--skip-welcome", "--skip-release-notes", "--new-window"],
  env,
});
app.on("window", w => console.log("window", w.url()));
let page = null;
for (let i = 0; i < 60 && !page; i++) {
  for (const w of app.windows()) {
    if (w.isClosed()) continue;
    if (await w.locator(".monaco-workbench").count().catch(() => 0)) { page = w; break; }
  }
  if (!page) await sleep(1000);
}
if (!page) { console.log("no workbench", app.windows().map(w => w.url())); process.exit(1); }
console.log("workbench at", page.url());
await sleep(3000);
for (const cmd of ["Toggle Do Not Disturb Mode", "Clear All Notifications"]) {
  await page.keyboard.press("F1"); await sleep(400);
  await page.keyboard.type(cmd, { delay: 10 }); await sleep(500);
  await page.keyboard.press("Enter"); await sleep(500);
}
await page.locator('.activitybar [aria-label^="Odoo Dev Kit"]').first().click();
const wv = page.frameLocator("iframe.webview.ready").frameLocator("iframe#active-frame");
await wv.locator(".page-list").waitFor({ timeout: 30000 });
// widen the sidebar so paths are readable
const sash = await page.locator(".part.sidebar").boundingBox();
await page.mouse.move(sash.x + sash.width - 1, 450); await page.mouse.down();
await page.mouse.move(sash.x + 470, 450, { steps: 8 }); await page.mouse.up(); await page.mouse.move(1000, 300);
await sleep(1500);
const type = async (loc, text) => { await loc.click(); await loc.pressSequentially(text, { delay: 35 }); await sleep(250); };
const fs = await import("node:fs");
fs.mkdirSync(`${R}/frames`, { recursive: true });
const cdp = await page.context().newCDPSession(page);
const frames = [];
cdp.on("Page.screencastFrame", async f => {
  const n = String(frames.length).padStart(5, "0");
  fs.writeFileSync(`${R}/frames/${n}.jpg`, Buffer.from(f.data, "base64"));
  frames.push({ n, t: f.metadata.timestamp });
  cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 });
const mark = Date.now(); console.log("MARK_START");
// Config page: environment and one addons path
await wv.locator('.page-btn[title="Update Configurations"]').click(); await sleep(600);
await type(wv.locator('input[placeholder^="/path/to/venv"]'), VENV);
await type(wv.locator('input[placeholder="/path/to/odoo-bin"]'), ODOO_BIN);
await sleep(900); // odoo-bin auto-detects the community addons path
// enable the http-port option
await wv.locator('.accordion-header:has-text("Developer")').first().click(); await sleep(400);
await wv.locator('.option-card:has-text("http-port")').first().click(); await sleep(600);
// Server page: database, module, port
await wv.locator('.page-btn[title="Start Server"]').click(); await sleep(700);
await type(wv.locator('.option-row:has(.cli-key:text-is("-d")) input'), "devkit_demo");
await wv.locator('.accordion-header:has-text("Server")').first().click(); await sleep(300);
await type(wv.locator('.option-row:has(.cli-key span:text-is("-i")) input'), "base");
await wv.locator('.accordion-header:has-text("Developer")').first().click(); await sleep(300);
await type(wv.locator('.option-row:has(.cli-key span:text-is("-p")) input'), "8099");
await sleep(400);
await wv.locator('button[title="Run server"]').click();
await sleep(9000);
await wv.locator('button[title="Stop server"]').click();
await sleep(2500);
console.log("MARK_END", (Date.now() - mark) / 1000);
await cdp.send("Page.stopScreencast");
fs.writeFileSync(`${R}/frames/index.json`, JSON.stringify(frames));
console.log("FRAMES", frames.length);
await app.close();
