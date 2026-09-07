import { SERVER_STATUS } from "../../protocol.js";
import { getInitialConfigState } from "../config/state.js";

export const DEFAULT_TESTING_CONFIG = {
	testTags: "",
	port: "",
};

export function createServerState(savedState = {}, init = {}) {
	return {
		config: getInitialConfigState(savedState, init.defaultCliOptions || {}),
		params: savedState.params || {},
		testing: { ...DEFAULT_TESTING_CONFIG, ...(savedState.testing || {}) },
		computedDbName: "",
		serverStatus: init.server?.status || SERVER_STATUS.STOPPED,
	};
}
