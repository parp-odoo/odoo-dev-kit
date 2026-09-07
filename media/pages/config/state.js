/**
 * Config page state.
 *
 * The catalog of CLI options and the defaults now come from the extension host
 * in the `app.init` payload, so this file only knows how to merge them.
 */

export function mergeCliOptionsWithDefaults(cliOptions = {}, defaults = {}) {
	const merged = {};

	for (const [groupName, options] of Object.entries(cliOptions || {})) {
		merged[groupName] = { ...(options || {}) };
	}

	for (const [groupName, groupDefaults] of Object.entries(defaults || {})) {
		merged[groupName] = { ...groupDefaults, ...(merged[groupName] || {}) };
	}

	return merged;
}

export function defaultConfigState(defaults = {}) {
	return {
		addons: [{ id: 1, name: "", path: "", enabled: true }],
		cliOptions: mergeCliOptionsWithDefaults({}, defaults),
		pythonVenv: "",
		odooBinPath: "",
		autoDetectDbName: true,
	};
}

export function getInitialConfigState(savedState, defaults = {}) {
	const savedConfig = savedState?.config || {};
	return {
		...defaultConfigState(defaults),
		...savedConfig,
		cliOptions: mergeCliOptionsWithDefaults(savedConfig.cliOptions || {}, defaults),
	};
}

export function countActiveOptions(cliOptions, selectedOptions, groupName) {
	const group = cliOptions.find(item => item.groupName === groupName);
	const total = group ? group.options.length : 0;
	const active = Object.values(selectedOptions[groupName] || {}).filter(Boolean).length;

	return ` (${active}/${total})`;
}
