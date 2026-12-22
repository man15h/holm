import { dev } from '$app/environment';
import { getAuth } from '$lib/server/config.js';
import { getViewer } from '$lib/server/session.js';
import { getUserPrefs } from '$lib/server/db.js';

export async function load({ cookies, url }) {
	const authConfig = getAuth();
	const user = getViewer(cookies, url);

	let authName = user?.name || null;
	let authUsername = user?.username || null;

	// Clean up one-time auth cookies
	if (cookies.get('auth_name') && !dev) {
		cookies.delete('auth_name', { path: '/' });
	}
	if (cookies.get('auth_username') && !dev) {
		cookies.delete('auth_username', { path: '/' });
	}

	// If auth is disabled, treat everyone as authenticated
	const isAuthenticated = !authConfig.enabled || !!authName;

	if (isAuthenticated) {
		return {
			authName: authName || (authConfig.enabled ? null : 'Guest'),
			authUsername: authUsername || null,
			devMode: dev,
			// Seed the client stores in the page payload (no /api/prefs round trip)
			// A visitor's stay in the browser: nothing is saved for them here.
			prefs: user && !user.guest ? await getUserPrefs(user.username) : null,
			guest: !!user?.guest
		};
	}

	return { authName: null, authUsername: null, devMode: dev };
}
