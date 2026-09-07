import { Accordion } from "../../components/accordion.js";
import { Input } from "../../components/input.js";
import { countActiveOptions, getInitialConfigState } from "./state.js";
import { normalizePath, resolveOdooRootFromBinPath } from "../../utils/paths.js";

const { Component, xml, useState, useEffect } = owl;

function joinPath(root, segment) {
	const sep = root.includes("\\") ? "\\" : "/";
	const cleanedRoot = String(root || "").replace(/[\\/]+$/g, "");
	return `${cleanedRoot}${sep}${segment}`;
}

/**
 * Configuration page.
 *
 * It writes the sidebar configuration into workspace state; the host's
 * `ProjectService` reads it back and turns it into an `OdooProject`.
 */
export class Config extends Component {
	static components = { Accordion, Input };
	static props = { bridge: Object, init: Object };

	setup() {
		this.bridge = this.props.bridge;
		this.cliOptions = this.props.init.cliOptions || [];

		this.state = useState({
			config: getInitialConfigState(
				this.bridge.getState(),
				this.props.init.defaultCliOptions || {},
			),
		});

		// Deriving the community addons path and the git repo from odoo-bin is a
		// convenience, so the user only has to fill in one field.
		useEffect(
			() => this.autoDetectFromOdooBin(),
			() => [this.state.config.odooBinPath],
		);

		useEffect(
			() => {
				this.bridge.persist({ config: this.state.config });
			},
			() => [JSON.stringify(this.state.config)],
		);
	}

	autoDetectFromOdooBin() {
		const odooRoot = resolveOdooRootFromBinPath(this.state.config.odooBinPath);
		if (!odooRoot) {
			return;
		}

		const changedAddons = this.ensureCommunityAddon(odooRoot);
		this.ensureGitRepository(odooRoot);

		if (changedAddons) {
			// Reassign so the persist effect observes the change.
			this.state.config.addons = [...this.state.config.addons];
		}
	}

	ensureCommunityAddon(odooRoot) {
		const communityAddonsPath = joinPath(odooRoot, "addons");
		const normalizedCommunity = normalizePath(communityAddonsPath);
		const addons = this.state.config.addons || [];

		const existing = addons.find(addon => {
			const name = String(addon?.name || "").trim().toLowerCase();
			return name === "community" || normalizePath(addon?.path || "") === normalizedCommunity;
		});

		if (existing) {
			let changed = false;
			if (normalizePath(existing.path) !== normalizedCommunity) {
				existing.path = communityAddonsPath;
				changed = true;
			}
			if (!String(existing.name || "").trim()) {
				existing.name = "community";
				changed = true;
			}
			if (existing.enabled === false) {
				existing.enabled = true;
				changed = true;
			}
			return changed;
		}

		const empty = addons.find(
			addon => !String(addon?.name || "").trim() && !String(addon?.path || "").trim(),
		);
		if (empty) {
			empty.name = "community";
			empty.path = communityAddonsPath;
			empty.enabled = true;
		} else {
			addons.unshift({
				id: Date.now(),
				name: "community",
				path: communityAddonsPath,
				enabled: true,
			});
		}
		return true;
	}

	ensureGitRepository(odooRoot) {
		const saved = this.bridge.getState();
		const gitPaths = Array.isArray(saved.gitPaths) ? [...saved.gitPaths] : [];
		const normalizedRoot = normalizePath(odooRoot);
		const existing = gitPaths.find(repo => normalizePath(repo?.path || "") === normalizedRoot);

		if (existing) {
			const needsBase = !String(existing.base || "").trim();
			const needsDev = !String(existing.dev || "").trim();
			if (!needsBase && !needsDev) {
				return;
			}
			existing.base = existing.base || "odoo";
			existing.dev = existing.dev || "odoo-dev";
		} else {
			const empty = gitPaths.find(repo => !String(repo?.path || "").trim());
			if (empty) {
				empty.path = odooRoot;
				empty.base = empty.base || "odoo";
				empty.dev = empty.dev || "odoo-dev";
			} else {
				gitPaths.push({ id: Date.now(), path: odooRoot, base: "odoo", dev: "odoo-dev" });
			}
		}

		this.bridge.persist({ gitPaths });
	}

	addPath() {
		this.state.config.addons.push({ id: Date.now(), name: "", path: "", enabled: true });
	}

	removePath(id) {
		this.state.config.addons = this.state.config.addons.filter(addon => addon.id !== id);
	}

	updateAddon(id, field, value) {
		const record = this.state.config.addons.find(addon => addon.id === id);
		if (record) {
			record[field] = value;
		}
	}

	updateEnvironment(field, value) {
		// Stored verbatim; the host normalizes quotes and separators when it
		// resolves the project.
		this.state.config[field] = value;
	}

	toggleCliOption(group, option, value) {
		const groupName = group.groupName;
		this.state.config.cliOptions = {
			...this.state.config.cliOptions,
			[groupName]: {
				...(this.state.config.cliOptions[groupName] || {}),
				[option.name]: value,
			},
		};
	}

	getCountStatus(groupName) {
		return countActiveOptions(this.cliOptions, this.state.config.cliOptions, groupName);
	}

	static template = xml`
        <div class="config-container">
            <div class="main-title">Server Configuration</div>

            <div class="section-title">Environment</div>
            <div class="options-list">
                <div class="option-row">
                    <div class="cli-key">Auto-detect DB name</div>
                    <div class="cli-input">
                        <Input
                            type="'checkbox'"
                            value="state.config.autoDetectDbName !== false"
                            onChange="(val) => this.state.config.autoDetectDbName = val"
                        />
                    </div>
                </div>
                <div class="option-row">
                    <div class="cli-key">Python venv</div>
                    <div class="cli-input">
                        <Input type="'text'" value="state.config.pythonVenv" placeholder="'/path/to/venv, /path/to/bin/python, or /path/to/bin/activate'"
                            onChange="(val) => this.updateEnvironment('pythonVenv', val)" />
                    </div>
                </div>
                <div class="option-row">
                    <div class="cli-key">Odoo bin</div>
                    <div class="cli-input">
                        <Input type="'text'" value="state.config.odooBinPath" placeholder="'/path/to/odoo-bin'"
                            onChange="(val) => this.updateEnvironment('odooBinPath', val)" />
                    </div>
                </div>
            </div>

            <div class="section-title">
                <span>Addons Paths</span>
                <button class="add-btn" t-on-click="addPath" title="Add Addons Path">
                    <i class="codicon codicon-add"></i>
                </button>
            </div>

            <div class="addons-list">
                <t t-foreach="state.config.addons" t-as="addon" t-key="addon.id">
                    <div class="addon-row">
                        <Input type="'text'" value="addon.name" placeholder="'Addon Name'"
                            onChange="(val) => this.updateAddon(addon.id, 'name', val)" />

                        <Input type="'text'" value="addon.path" placeholder="'/home/user/odoo/custom_addons'"
                            onChange="(val) => this.updateAddon(addon.id, 'path', val)" />

                        <button class="delete-btn" title="Delete"
                            t-on-click="() => this.removePath(addon.id)">
                            <i class="codicon codicon-trash"/>
                        </button>
                    </div>
                </t>
            </div>

            <div class="section-title">Cli Options</div>

            <Accordion
                class="cli-group"
                t-foreach="cliOptions"
                t-as="group"
                t-key="group.groupName"
                title="group.groupName"
                info="this.getCountStatus(group.groupName)"
            >
                <div class="options-grid">
                    <t t-foreach="group.options" t-as="option" t-key="option.name">
                        <t t-set="isEnable"
                           t-value="state.config.cliOptions[group.groupName] and state.config.cliOptions[group.groupName][option.name]" />

                        <div class="option-card"
                             t-att-title="option.description"
                             t-on-click="() => this.toggleCliOption(group, option, !isEnable)">

                            <Input type="'checkbox'" value="isEnable"/>

                            <span class="option-label" t-out="option.name"/>
                        </div>
                    </t>
                </div>
            </Accordion>
        </div>
    `;
}
