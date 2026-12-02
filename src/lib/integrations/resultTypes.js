// The kinds of result an integration can return, and how the search bar
// shows each. A result names its kind in `meta.kind`, a search section in its
// provider's `kind`; anything else shows as `other`. A new kind is a new row
// here, and nowhere else.
//
//   icon    the glyph when there's no thumbnail: SVG children on a 24×24
//           stroke-only viewBox
//   layout  how a section of this kind lays out: list, grid (photo tiles),
//           poster, video, tracks (compact cover-and-title cards)
//   order   where the section sits; lower comes first. Documents and files
//           lead, since a search on a home dashboard is most often for a paper
//   detail  the detail view's look: poster (art beside the text) or compact
//           (the icon, also while it loads)
//   buttons the result's buttons, from BUTTONS. The result brings the rest
//           itself (details, play, its `action`, search inside a `filter`),
//           and all of them line up in BUTTONS order
//   states  optional: a glyph per `meta.status` that replaces `icon` for a
//           result in that state

/** The buttons a result can have, in the order the ⌘K panel lists them. */
export const BUTTONS = ['details', 'play', 'search-inside', 'open', 'open-other-tab', 'copy-link', 'action'];

/**
 * The blocks a detail view is made of, in the order it shows them: `head`
 * beside the art under the title, `body` below. Each shows these keys of an
 * integration's `details` reply (_types.js).
 *
 *   facts   `facts`, `pinned` and `rating`, on one line
 *   genres  `genres` as chips
 *   fields  `fields`, a label and value grid
 *   text    `markdown` or `html`, live boxes with `checklist`
 *   about   `tagline`, `overview` (its links clickable) and `cast`
 */
export const DETAIL_BLOCKS = { head: ['facts', 'genres'], body: ['fields', 'text', 'about'] };

/** The options a search section may set, and nothing else. contract.js checks them. */
export const SEARCH_OPTIONS = ['label', 'kind', 'shelf', 'only', 'delay', 'filters', 'failMessage', 'query'];

const LINK = ['open', 'open-other-tab', 'copy-link'];

/** @type {Record<string, { icon: string, states?: Record<string, string>, layout: string, order: number, detail: 'poster'|'compact', buttons: string[] }>} */
export const RESULT_TYPES = {
	document: {
		icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
		layout: 'list', order: 0, detail: 'compact', buttons: LINK
	},
	file: {
		icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
		layout: 'list', order: 1, detail: 'poster', buttons: LINK
	},
	event: {
		icon: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 2v4"/><path d="M16 2v4"/>',
		layout: 'list', order: 2, detail: 'compact', buttons: LINK
	},
	card: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7h8"/><path d="M8 11h4"/>',
		layout: 'list', order: 3, detail: 'compact', buttons: LINK
	},
	bookmark: {
		icon: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
		layout: 'list', order: 4, detail: 'poster', buttons: LINK
	},
	model: {
		icon: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
		layout: 'list', order: 5, detail: 'poster', buttons: LINK
	},
	collection: {
		icon: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
		layout: 'list', order: 6, detail: 'poster', buttons: LINK
	},
	tag: {
		icon: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
		layout: 'list', order: 7, detail: 'poster', buttons: LINK
	},
	media: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4Z"/>',
		layout: 'poster', order: 8, detail: 'poster', buttons: LINK
	},
	// Albums, artists, songs and playlists: media's look, in compact cards.
	music: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4Z"/>',
		layout: 'tracks', order: 8, detail: 'poster', buttons: LINK
	},
	// No glyph of its own today: a video without a thumbnail shows the file icon.
	video: {
		icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
		layout: 'video', order: 9, detail: 'poster', buttons: LINK
	},
	photo: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
		layout: 'grid', order: 10, detail: 'poster', buttons: LINK
	},
	recipe: {
		icon: '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
		layout: 'list', order: 99, detail: 'poster', buttons: LINK
	},
	article: {
		icon: '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>',
		layout: 'list', order: 99, detail: 'poster', buttons: LINK
	},
	// GitHub and Gitea rows: the glyph says what it is and its state, `meta.color` the state too.
	repo: {
		icon: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
		layout: 'list', order: 99, detail: 'poster', buttons: LINK
	},
	issue: {
		icon: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
		states: {
			Closed: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'
		},
		layout: 'list', order: 99, detail: 'poster', buttons: LINK
	},
	pr: {
		icon: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M6 9v12"/>',
		states: {
			Merged: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
			Closed: '<circle cx="6" cy="6" r="3"/><path d="M6 9v12"/><path d="m21 3-6 6"/><path d="m21 9-6-6"/><path d="M18 11.5V15"/><circle cx="18" cy="18" r="3"/>'
		},
		layout: 'list', order: 99, detail: 'poster', buttons: LINK
	},
	other: {
		icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
		layout: 'list', order: 99, detail: 'poster', buttons: LINK
	}
};

/** The row for a kind, `other` for an unknown or missing one. */
export function resultType(kind) {
	return RESULT_TYPES[kind] || RESULT_TYPES.other;
}

/** The glyph for a kind in a state: the state's own if the type has one, else the type's. */
export function resultIcon(kind, status) {
	const type = resultType(kind);
	return type.states?.[status] || type.icon;
}
