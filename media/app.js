import { Bridge } from "./bridge.js";
import { EVENT, SERVER_STATUS } from "./protocol.js";
import { Config } from "./pages/config/Config.js";
import { GitControl } from "./pages/git-control/GitControl.js";
import { Server } from "./pages/server/Server.js";

const { Component, useState, useEffect, onWillDestroy, mount, xml } = owl;

const PAGES = [
	{ name: "Server", title: "Start Server", icon: "codicon-run", component: Server },
	{
		name: "Config",
		title: "Update Configurations",
		icon: "codicon-settings",
		iconOnly: true,
		component: Config,
	},
	{ name: "Git", title: "Git Control", icon: "codicon-source-control", component: GitControl },
];

class App extends Component {
	static components = { Server, Config, GitControl };
	static props = { bridge: Object, init: Object };

	static template = xml`
        <div class="page-list">
            <div class="page-list-main">
                <t t-foreach="mainPages" t-as="page" t-key="page.name">
                    <t t-set="active" t-value="page.name === state.activePage" />
                    <div
                        t-attf-class="page-btn {{active ? 'active' : ''}}"
                        t-on-click="() => this.selectPage(page)"
                        t-att-title="page.title"
                    >
                        <i t-attf-class="codicon {{page.icon}}"/>
                        <span t-out="page.name"/>
                    </div>
                </t>
            </div>
            <div class="page-list-side">
                <t t-foreach="sidePages" t-as="page" t-key="page.name">
                    <t t-set="active" t-value="page.name === state.activePage" />
                    <div
                        t-attf-class="page-btn page-btn-icon-only {{active ? 'active' : ''}}"
                        t-on-click="() => this.selectPage(page)"
                        t-att-title="page.title"
                    >
                        <i t-attf-class="codicon {{page.icon}}"/>
                    </div>
                </t>
            </div>
        </div>
        <t t-component="activeComponent" bridge="props.bridge" init="appState" />
    `;

	setup() {
		this.bridge = this.props.bridge;
		this.pages = PAGES;

		this.state = useState({
			activePage: this.bridge.getState().activePage || PAGES[0].name,
		});

		// Application-level state: seeded by the host's `app.init` payload and
		// kept live, so a page that is unmounted and shown again does not fall
		// back to a stale snapshot.
		this.appState = useState({
			cliOptions: this.props.init.cliOptions || [],
			defaultCliOptions: this.props.init.defaultCliOptions || {},
			server: this.props.init.server || { status: SERVER_STATUS.STOPPED },
			project: this.props.init.project || null,
			copilotAvailable: Boolean(this.props.init.copilotAvailable),
		});

		const off = this.bridge.onMany({
			[EVENT.SERVER_STATUS]: message => {
				this.appState.server = message.server || { status: SERVER_STATUS.STOPPED };
			},
			[EVENT.PROJECT_CHANGED]: message => {
				this.appState.project = message.project;
			},
			[EVENT.AI_AVAILABILITY]: message => {
				this.appState.copilotAvailable = Boolean(message.available);
			},
		});
		onWillDestroy(off);

		useEffect(
			() => {
				this.bridge.persist({ activePage: this.state.activePage });
			},
			() => [this.state.activePage],
		);
	}

	get mainPages() {
		return this.pages.filter(page => !page.iconOnly);
	}

	get sidePages() {
		return this.pages.filter(page => page.iconOnly);
	}

	get activeComponent() {
		const page = this.pages.find(candidate => candidate.name === this.state.activePage);
		return (page || this.pages[0]).component;
	}

	selectPage(page) {
		this.state.activePage = page.name;
	}
}

(async () => {
	const bridge = new Bridge(acquireVsCodeApi());
	const init = (await bridge.initialize()) || {};
	mount(App, document.body, { props: { bridge, init } });
})();
