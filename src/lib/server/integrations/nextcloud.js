// Nextcloud integration.
//
// Surfaces:
//   - searchProviders.files — searches files via OCS Unified Search API
//   - proxy.thumbnail — the files' thumbnails, fetched with the user's app password

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields }) => {
	const basic = auth.basic('username', 'appPassword');
	return {
		contract: 1,
		id: 'nextcloud',
		name: 'Nextcloud',
		icon: 'di:nextcloud',
		shortcut: 'f',
		description: 'File storage with search',
		// OCS endpoints answer only requests that say they are API calls.
		auth: (config) => ({ ...basic(config), 'OCS-APIRequest': 'true' }),

		configSchema: [
			fields.url('Nextcloud', { placeholder: 'https://cloud.example.com' }),
			fields.text('username', 'Username', { placeholder: 'your-username' }),
			fields.secret('appPassword', 'App Password', {
				help: '1. Open **Settings → Security**\n2. Scroll to **Devices & Sessions**\n3. Enter a name and click **Create new app password**\n4. Copy the generated password',
				helpUrl: { path: '/settings/user/security', label: 'Open security settings' }
			})
		],

		test: {
			path: '/ocs/v2.php/cloud/user?format=json',
			rejected: 'Authentication failed — check username and app password',
			ok: (data, { config }) => `Connected as ${data?.ocs?.data?.displayname || data?.ocs?.data?.['display-name'] || config.username}`
		},

		searchProviders: {
			files: {
				label: 'Files',
				async query({ api, proxyUrl, query, limit }) {
					const trimmed = (query || '').trim();
					if (!trimmed) return { results: [] };
					const data = await api.get('/ocs/v2.php/search/providers/files/search', {
						query: { term: trimmed, limit: Math.min(limit || 10, 25), format: 'json' }
					});
					const entries = data?.ocs?.data?.entries || [];
					return {
						results: entries.map((entry, i) => ({
							id: entry.resourceUrl || String(i),
							title: entry.title || 'Untitled',
							subtitle: entry.subline || '',
							thumbnail: entry.thumbnailUrl ? proxyUrl('thumbnail', btoa(entry.thumbnailUrl)) : null,
							href: entry.resourceUrl || api.base,
							meta: { kind: 'file' }
						}))
					};
				}
			}
		},

		proxy: {
			// Hand-written, not `image`: the id is a whole upstream URL, which
			// may carry the server's own subpath, so it can't be an API path.
			thumbnail: {
				defaultCacheControl: 'private, max-age=3600',
				async fetch({ api, config, params, fetch }) {
					const id = params.path?.[0];
					if (!id) return new Response('Missing thumbnail reference', { status: 400 });
					// The ID is a base64-encoded upstream thumbnail URL
					let upstreamUrl;
					try {
						upstreamUrl = atob(id);
					} catch {
						return new Response('Invalid thumbnail reference', { status: 400 });
					}
					// Resolve relative URLs, then require the exact origin of the
					// configured server: the request carries the user's credentials.
					const base = api.base;
					if (upstreamUrl.startsWith('/') && !upstreamUrl.startsWith('//')) {
						upstreamUrl = base + upstreamUrl;
					}
					if (!sameOrigin(upstreamUrl, base)) {
						return new Response('Thumbnail URL not on configured Nextcloud host', { status: 403 });
					}
					return fetch(upstreamUrl, { method: 'GET', headers: basic(config) });
				}
			}
		}
	};
};

function sameOrigin(url, base) {
	try {
		return new URL(url).origin === new URL(base).origin;
	} catch {
		return false;
	}
}
