import { EVENT, REQUEST } from "./protocol.js";
import { clonePlainState } from "./utils/general-utils.js";

/**
 * The sidebar's single channel to the extension host.
 *
 * Components never call `postMessage` or attach their own `message` listener:
 * they `send()` a named request and `on()` a named event. That keeps the
 * protocol greppable and stops every page from re-implementing persistence.
 */
export class Bridge {
	constructor(vscode) {
		this.vscode = vscode;
		this._handlers = new Map();
		window.addEventListener("message", event => this._dispatch(event.data));
	}

	send(type, payload = {}) {
		this.vscode.postMessage({ type, ...payload });
	}

	on(type, handler) {
		let handlers = this._handlers.get(type);
		if (!handlers) {
			handlers = new Set();
			this._handlers.set(type, handlers);
		}
		handlers.add(handler);
		return () => handlers.delete(handler);
	}

	/** Delivers one host event to the handlers subscribed to its type. */
	_dispatch(message) {
		if (!message || typeof message.type !== "string") {
			return;
		}
		const handlers = this._handlers.get(message.type);
		if (!handlers) {
			return;
		}
		// Copy first: a handler may unsubscribe itself (see `initialize`).
		for (const handler of [...handlers]) {
			try {
				handler(message);
			} catch (error) {
				console.error(`Odoo Dev Kit: handler for "${message.type}" failed`, error);
			}
		}
	}

	/** Subscribes to several events at once; returns one unsubscribe function. */
	onMany(handlersByType) {
		const offs = Object.entries(handlersByType).map(([type, handler]) =>
			this.on(type, handler),
		);
		return () => offs.forEach(off => off());
	}

	notify(level, message) {
		this.send(REQUEST.NOTIFY, { level, message });
	}

	getState() {
		return this.vscode.getState() || {};
	}

	/** Merges a patch into the sidebar state and persists it in the workspace. */
	persist(patch) {
		const next = clonePlainState({ ...this.getState(), ...patch }) || {};
		this.vscode.setState(next);
		this.send(REQUEST.PERSIST_STATE, { state: next });
		return next;
	}

	/** Replaces the local copy of the state without echoing it back to the host. */
	adopt(state) {
		const next = clonePlainState(state) || {};
		this.vscode.setState(next);
		return next;
	}

	/**
	 * Handshake: announce readiness and wait for the host's `app.init` payload.
	 * Falls back to whatever is cached locally if the host does not answer.
	 */
	async initialize(timeoutMs = 3000) {
		const received = new Promise(resolve => {
			const off = this.on(EVENT.INIT, message => {
				off();
				resolve(message);
			});
		});
		const timedOut = new Promise(resolve => setTimeout(() => resolve(null), timeoutMs));

		this.send(REQUEST.READY);
		const init = await Promise.race([received, timedOut]);

		if (init && init.state) {
			this.adopt(init.state);
		}
		return init;
	}
}
