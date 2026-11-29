# Regenerating the demo GIF

`docs/demo.gif` is a real recording: a throwaway VS Code instance with this
extension loaded configures Odoo, then starts a server that installs `base`
into a scratch database.

```bash
W=$(mktemp -d)
mkdir -p "$W/udd/User" "$W/exts" "$W/ws"
cp docs/demo/settings.json "$W/udd/User/settings.json"
npm run compile
(cd "$W" && npm i playwright-core@1.49.1)
cp docs/demo/record.mjs "$W/"
ODOO_VENV=/path/to/venv ODOO_BIN=/path/to/odoo/odoo-bin node "$W/record.mjs" "$W" "$PWD"
docs/demo/make-gif.sh "$W"
dropdb devkit_demo   # the scratch database created during the recording
```

It needs a display (the VS Code window opens while it records), PostgreSQL,
and a free port 8099.
