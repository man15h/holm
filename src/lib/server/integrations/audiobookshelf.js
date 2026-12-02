// Audiobookshelf integration.
//
// Surfaces:
//   - searchProviders.books — searches audiobooks and podcasts in every
//     library the user can see
//
// Auth is an API key sent as a bearer token. Audiobookshelf applies that
// user's library access to every call.

// A server with many libraries would fan out one search per library; past
// this many, the extra ones are skipped.
const MAX_LIBRARIES = 6;

// Covers render 174 CSS px tall; 3x covers phone screens.
const COVER_SIZE = 520;

const ITEM_ID = /^[A-Za-z0-9-]+$/;

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'audiobookshelf',
	name: 'Audiobookshelf',
	icon: 'di:audiobookshelf',
	shortcut: 'abs',
	description: 'Audiobooks and podcasts — search your libraries',
	auth: auth.bearer('apiKey'),

	configSchema: [
		fields.url('Audiobookshelf', { placeholder: 'https://audiobooks.example.com' }),
		fields.apiKey({
			help: '1. An admin opens **Settings → API Keys** and clicks **Add API Key**\n2. Under **Act on behalf of**, pick your user\n3. Copy the key — it is shown once\n\nOn versions before 2.26, copy the **API token** from your account page instead.',
			helpUrl: { path: '/config/api-keys', label: 'Open Audiobookshelf API keys' }
		})
	],

	test: {
		path: '/api/me',
		rejected: 'API key rejected — check that it is valid',
		ok: (me) => `Signed in as ${me?.username || 'Audiobookshelf user'}`
	},

	searchProviders: {
		books: {
			label: 'Books',
			kind: 'media',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };

				const max = Math.min(limit || 10, 25);
				const libraries = ((await api.get('/api/libraries'))?.libraries || []).slice(0, MAX_LIBRARIES);
				const perLibrary = await Promise.all(
					libraries.map(async (lib) => {
						const res = await api.fetch(`/api/libraries/${encodeURIComponent(lib.id)}/search`, {
							query: { q: trimmed, limit: max },
							accept: 'application/json'
						});
						if (!res.ok) return [];
						const found = await res.json();
						return [...(found?.book || []), ...(found?.podcast || [])].map((m) => m.libraryItem);
					})
				);
				const items = perLibrary.flat().filter((item) => item?.id && ITEM_ID.test(item.id));
				return {
					results: items.slice(0, max).map((item) => {
						const meta = item.media?.metadata || {};
						const isPodcast = item.mediaType === 'podcast';
						return {
							id: item.id,
							title: meta.title || 'Untitled',
							subtitle: [isPodcast ? 'Podcast' : 'Audiobook', isPodcast ? meta.author : meta.authorName]
								.filter(Boolean)
								.join(' · '),
							thumbnail: item.media?.coverPath ? proxyUrl('cover', item.id, { ts: item.updatedAt || '' }) : undefined,
							href: `${api.base}/item/${item.id}`,
							meta: { kind: 'media' }
						};
					})
				};
			}
		}
	},

	proxy: {
		cover: image({ match: ITEM_ID, path: (id) => `/api/items/${id}/cover?width=${COVER_SIZE}`, cacheControl: 'private, max-age=86400' })
	}
});
