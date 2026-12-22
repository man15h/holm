import { getClientConfig, getAuth } from '$lib/server/config.js';
import { getViewer } from '$lib/server/session.js';

export async function load({ cookies, url }) {
	const authConfig = getAuth();
	const user = getViewer(cookies, url);
	const authenticated = !authConfig.enabled || !!user;
	return {
		config: await getClientConfig({ authenticated, user })
	};
}
