// Immich integration.
//
// Surfaces:
//   - searchProviders.photos — POSTs to /api/search/smart, returns thumbnails
//   - proxy.thumbnail — the photos' thumbnails, fetched with the user's key

// Immich asset ids are UUIDs.
const ASSET_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIZES = new Set(['thumbnail', 'preview', 'fullsize']);

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'immich',
	name: 'Immich',
	icon: 'di:immich',
	shortcut: 'photos',
	description: 'Photo library with smart search',
	auth: auth.header('x-api-key', 'apiKey'),

	configSchema: [
		fields.url('Immich'),
		fields.apiKey({
			help: '1. Open **Account Settings → API Keys**\n2. Click **New API Key** and give it a name\n3. Enable scopes: `user.read`, `asset.read`, `asset.view`\n4. Copy the key and paste it here',
			helpUrl: { path: '/user-settings?isOpen=api-keys', label: 'Get your API key' }
		})
	],

	// /api/users/me confirms the key is valid AND has user.read. A key missing
	// a scope gets a 403 like "Missing required permission: user.read", shown
	// verbatim so users know which box to tick.
	test: {
		path: '/api/users/me',
		rejected: async (res) => {
			const detail = await readImmichError(res);
			if (res.status === 401) return detail || 'API key rejected by Immich';
			return detail
				? `${detail}. Re-create your API key in Immich with user.read, asset.read, and asset.view enabled.`
				: 'API key is missing required permissions. Enable user.read, asset.read, and asset.view in Immich.';
		},
		ok: (me) => `Connected as ${me?.email || me?.name || 'Immich user'}`
	},

	searchProviders: {
		photos: {
			label: 'Photos',
			kind: 'photo',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				const data = await api.post('/api/search/smart', { query: trimmed, size: Math.min(limit || 20, 50) });
				return {
					results: (data?.assets?.items || []).map((asset) => ({
						id: asset.id,
						title: asset.originalFileName || asset.id,
						// 256×256, ~20 KB: search results are small tiles.
						thumbnail: proxyUrl('thumbnail', asset.id, { size: 'thumbnail' }),
						href: `${api.base}/photos/${asset.id}`,
						meta: {
							kind: 'photo',
							takenAt: asset.fileCreatedAt || asset.localDateTime || null
						}
					})),
					more: `${api.base}/search?${new URLSearchParams({ query: JSON.stringify({ query: trimmed }) })}`
				};
			}
		}
	},

	proxy: {
		thumbnail: image({
			match: ASSET_ID,
			path: (id, query) => {
				const size = SIZES.has(query.get('size')) ? query.get('size') : 'preview';
				return `/api/assets/${encodeURIComponent(id)}/thumbnail?size=${size}`;
			}
		})
	}
});

// Immich returns { message, error, statusCode } JSON for API errors.
async function readImmichError(res) {
	try {
		const body = await res.json();
		return body?.message || body?.error || '';
	} catch {
		return '';
	}
}
