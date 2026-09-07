import { Accordion } from "../../components/accordion.js";
import { EVENT, REQUEST, SERVER_STATUS, isServerActive } from "../../protocol.js";
import { Input } from "../../components/input.js";
import { createServerState } from "./state.js";

const { Component, xml, useState, useEffect, onWillDestroy } = owl;

const INPUT_TYPE_BY_OPTION_TYPE = {
	boolean: "checkbox",
	text: "text",
	number: "text",
	list: "text",
};

/**
 * Server page.
 *
 * It renders the configuration and asks the host to act on it. It no longer
 * builds odoo-bin command lines, validates the environment, or decides whether
 * the server is running: that all lives in the extension's feature services.
 */
export class Server extends Component {
	static components = { Input, Accordion };
	static props = { bridge: Object, init: Object };

	setup() {
		this.bridge = this.props.bridge;
		this.cliOptions = this.props.init.cliOptions || [];
		this._dbRequestId = 0;
		this._lastAddonPath = "";

		this.state = useState(createServerState(this.bridge.getState(), this.props.init));

		useEffect(
			() => {
				this.bridge.persist({
					params: this.state.params,
					config: this.state.config,
					testing: this.state.testing,
				});
			},
			() => [
				JSON.stringify(this.state.params),
				JSON.stringify(this.state.config),
				JSON.stringify(this.state.testing),
			],
		);

		const off = this.bridge.onMany({
			[EVENT.SERVER_STATUS]: message => {
				this.state.serverStatus = message.server?.status || SERVER_STATUS.STOPPED;
			},
			[EVENT.DATABASE_NAME_RESOLVED]: message => {
				if (message.requestId !== this._dbRequestId) {
					return;
				}
				this.state.computedDbName = (message.dbName || "").trim();
			},
		});
		onWillDestroy(off);

		useEffect(
			() => {
				this.requestDatabaseName();
			},
			() => [
				JSON.stringify(this.state.config.addons),
				(this.state.params.database || "").trim(),
			],
		);
	}

	/* ----------------------------------------------------------------- */
	/* Derived state                                                      */
	/* ----------------------------------------------------------------- */

	get isRunning() {
		return isServerActive(this.state.serverStatus);
	}

	getValidAddons() {
		return (this.state.config.addons || []).filter(addon => (addon.path || "").trim() !== "");
	}

	getFirstAddonPath() {
		const [first] = this.getValidAddons();
		return first ? (first.path || "").trim() : "";
	}

	getEnabledOptions(group) {
		const enabled = this.state.config.cliOptions?.[group.groupName] || {};
		return group.options.filter(option => enabled[option.name] && option.name !== "database");
	}

	getValue(option) {
		return this.state.params[option.name] ?? (option.type === "boolean" ? false : "");
	}

	getInputTypeForOption(option) {
		return INPUT_TYPE_BY_OPTION_TYPE[option.type] || "text";
	}

	getOptionPlaceholder(option) {
		const computedDbName = (this.state.computedDbName || "").trim();
		if (option.name === "database" && computedDbName) {
			return computedDbName;
		}
		return option.name;
	}

	getDatabasePlaceholder() {
		return this.getOptionPlaceholder({ name: "database" });
	}

	shouldShowDatabaseField() {
		const serverOptions = this.state.config.cliOptions?.Server || {};
		return (
			!!serverOptions.database ||
			!!(this.state.params.database || "").trim() ||
			!!(this.state.computedDbName || "").trim()
		);
	}

	hasAnyEnabledCliOption() {
		const groups = Object.values(this.state.config.cliOptions || {});
		return groups.some(group => Object.values(group || {}).some(Boolean));
	}

	hasConfiguration() {
		const hasEnv =
			(this.state.config.pythonVenv || "").trim() !== "" ||
			(this.state.config.odooBinPath || "").trim() !== "";
		return this.getValidAddons().length > 0 || this.hasAnyEnabledCliOption() || hasEnv;
	}

	/* ----------------------------------------------------------------- */
	/* Edition                                                            */
	/* ----------------------------------------------------------------- */

	updateParam(option, value) {
		this.state.params[option.name] = value;
	}

	updateDatabase(value) {
		this.state.params.database = value;
	}

	updateTestingField(key, value) {
		this.state.testing[key] = value;
	}

	toggleAddonEnabled(addon, value) {
		const record = this.state.config.addons.find(candidate => candidate.id === addon.id);
		if (record) {
			record.enabled = !!value;
		}
	}

	/* ----------------------------------------------------------------- */
	/* Actions                                                            */
	/* ----------------------------------------------------------------- */

	/** Asks the host for the `testdb-<version>` name of the first addon repo. */
	requestDatabaseName() {
		if (this.state.config.autoDetectDbName === false) {
			return;
		}
		if ((this.state.params.database || "").trim()) {
			return;
		}

		const addonPath = this.getFirstAddonPath();
		if (!addonPath || addonPath === this._lastAddonPath) {
			return;
		}

		this._lastAddonPath = addonPath;
		this.state.computedDbName = "";
		this._dbRequestId += 1;
		this.bridge.send(REQUEST.RESOLVE_DATABASE_NAME, {
			requestId: this._dbRequestId,
			path: addonPath,
		});
	}

	runServer(runMode = "update") {
		this.bridge.send(REQUEST.START_SERVER, { runMode });
	}

	stopServer() {
		this.bridge.send(REQUEST.STOP_SERVER);
	}

	initializeDatabase() {
		this.bridge.send(REQUEST.INITIALIZE_DATABASE);
	}

	runTests() {
		this.bridge.send(REQUEST.RUN_TESTS, { testing: { ...this.state.testing } });
	}

	static template = xml`
        <div class="server-container">
            <div class="main-title">Server Parameters</div>

            <div class="section-title">Actions</div>
            <div class="action-buttons">
                <button class="icon-btn primary-btn" t-on-click="() => this.runServer()" title="Run server">
                    <i class="codicon codicon-debug-start"/>
                </button>
                <button class="icon-btn danger-btn" t-on-click="initializeDatabase" title="Drop database and reinitialize">
                    <i class="codicon codicon-trash"/>
                </button>
                <div class="action-right">
                    <button
                        t-att-class="isRunning ? 'icon-btn stop-btn active' : 'icon-btn stop-btn'"
                        t-att-disabled="!isRunning"
                        t-on-click="stopServer"
                        title="Stop server"
                    >
                        <i class="codicon codicon-debug-stop"/>
                    </button>
                    <span
                        t-att-class="isRunning ? 'running-indicator active' : 'running-indicator'"
                        t-att-title="'Server ' + state.serverStatus"
                    />
                </div>
            </div>

            <t t-if="!this.hasConfiguration()">
                <div class="empty-state">
                    No configuration found. Configure your environment, addons, or CLI options first.
                </div>
            </t>

            <t t-set="validAddons" t-value="this.getValidAddons()"/>
            <t t-if="validAddons.length">
                <div class="section-title">Configured Addons</div>
                <div class="options-grid">
                    <t t-foreach="validAddons" t-as="addon" t-key="addon.id">
                        <div class="option-card" t-att-title="addon.path || addon.name || ''">
                            <Input
                                type="'checkbox'"
                                value="addon.enabled !== false"
                                onChange="(val) => this.toggleAddonEnabled(addon, val)"
                            />
                            <span class="option-label" t-out="addon.name || addon.path || 'Unnamed addon'"/>
                        </div>
                    </t>
                </div>
            </t>

            <t t-if="this.shouldShowDatabaseField()">
                <div class="section-title">Database</div>
                <div class="options-list">
                    <div class="option-row" title="Database(s) used when installing or updating modules.">
                        <div class="cli-key">-d</div>
                        <div class="cli-input">
                            <Input
                                type="'text'"
                                value="state.params.database || ''"
                                placeholder="this.getDatabasePlaceholder()"
                                onChange="(val) => this.updateDatabase(val)"
                            />
                        </div>
                    </div>
                </div>
            </t>

            <t t-foreach="cliOptions" t-as="group" t-key="group.groupName">
                <t t-set="options" t-value="this.getEnabledOptions(group)" />

                <div t-if="options.length" class="cli-group">
                    <Accordion
						title="group.groupName"
						info="' (' + options.length + ')'"
					>
                        <div class="options-list">
                            <div
                                t-foreach="options"
                                t-as="option"
                                t-key="option.name"
                                class="option-row"
                                t-att-title="option.description"
                            >
                                <div class="cli-key">
                                    <span t-out="option.key"/>
                                </div>

                                <div class="cli-input">
                                    <Input
                                        type="getInputTypeForOption(option)"
                                        value="this.getValue(option)"
                                        placeholder="this.getOptionPlaceholder(option)"
                                        onChange="(val) => this.updateParam(option, val)"
                                    />
                                </div>
                            </div>
                        </div>
                    </Accordion>
                </div>
            </t>

            <div class="test-command-section">
                <div class="main-title test-title">
                    <span>Testing</span>    
                    <button class="test-run-btn" t-on-click="runTests" title="Run tests in a separate terminal">
                        <i class="codicon codicon-beaker"/>
                        <span>Run Test</span>
                    </button>   
                </div>
                <div class="options-list">
                    <div class="option-row">
                        <div class="cli-key">Test Tags</div>
                        <div class="cli-input">
                            <Input
                                type="'text'"
                                value="state.testing.testTags"
                                placeholder="'.test_fix_was_faster'"
                                onChange="(val) => this.updateTestingField('testTags', val)"
                            />
                        </div>
                    </div>
                    <div class="option-row">
                        <div class="cli-key">Port</div>
                        <div class="cli-input">
                            <Input
                                type="'text'"
                                value="state.testing.port"
                                placeholder="'8021'"
                                onChange="(val) => this.updateTestingField('port', val)"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}
