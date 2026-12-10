// The kinds of result an integration can return, and how the search bar
// shows each. A result names its kind in `meta.kind`, a search section in its
// provider's `kind`; anything else shows as `other`. A new kind is a new row
// here, and nowhere else. A row says only where it differs from DEFAULTS.
//
//   icon    the glyph when there's no thumbnail: SVG children on a 24×24
//           stroke-only viewBox
//   layout  how a section of this kind lays out: list, grid (photo tiles),
//           poster, video, tracks (compact cover-and-title cards)
//   order   where the section sits; lower comes first. Documents and files
//           lead, since a search on a home dashboard is most often for a paper
//   detail  the detail view's look: poster (art beside the text), compact
//           (the icon, also while it loads), icon (compact, with the
//           thumbnail as its icon: a feed's) or hero (the backdrop is the
//           photo across the top, with no art: a recipe)
//   states  optional: a glyph per `meta.status` that replaces `icon` for a
//           result in that state
//   split   the detail view is two columns: the text on the left, its rows
//           and buttons on the right
//   caption with a photo, the title, the note row and the text sit under it
//           on the left, and the card beside it keeps the other rows
//
// Every result with a link gets the three link buttons; it brings the rest
// itself (details, play, its `action`, search inside a `filter`), and all of
// them line up in BUTTONS order.

/** The buttons a result can have, in the order the ⌘K panel lists them. */
export const BUTTONS = ['details', 'play', 'search-inside', 'open', 'open-other-tab', 'copy-link', 'action'];

/**
 * The blocks a detail view is made of, in the order it shows them: `head`
 * under the title, `body` below it, beside the art. A
 * recipe takes the full width under both, and a split view moves `fields` to
 * its right-hand column. Each shows these keys of an integration's `details`
 * reply (_types.js).
 *
 *   facts   `facts`, `pinned` and `rating` as one quiet line of text
 *   genres  `people` as name chips with initials, then `genres` as chips
 *   fields  `fields`, a label and value grid
 *   recipe  `recipe`: ingredients beside the steps, above them on a phone
 *   text    `markdown` or `html`, live boxes with `checklist`
 *   comments `comments`, a thread of names, times and text
 *   about   `tagline`, `overview` (its links clickable) and `cast`
 */
export const DETAIL_BLOCKS = { head: ['facts', 'genres'], body: ['fields', 'recipe', 'text', 'comments', 'about'] };

/** The icons a `fields` row may lead with in place of its label (`icon`): SVG children, as `icon` above. */
export const FIELD_ICONS = {
	camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
	file: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
	place: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
	date: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
	added: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
	page: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 13H8"/><path d="M16 17H8"/><path d="M16 13h-2"/>',
	person: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
	note: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
	type: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>'
};

/** The options a search section may set, and nothing else. contract.js checks them. */
export const SEARCH_OPTIONS = ['label', 'kind', 'shelf', 'only', 'delay', 'filters', 'failMessage', 'query'];

/** What a row leaves out: a list, sorted last, with the poster detail and the file glyph. */
export const DEFAULTS = {
	icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
	layout: 'list',
	order: 99,
	detail: 'poster'
};

/** @type {Record<string, { icon?: string, states?: Record<string, string>, layout?: string, order?: number, detail?: 'poster'|'compact'|'icon'|'hero', split?: boolean }>} */
export const RESULT_TYPES = {
	document: {
		icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
		order: 0, detail: 'compact'
	},
	// A note (a memo) is text, not a file: no file stage, one column.
	note: {
		icon: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
		order: 0, detail: 'compact'
	},
	file: { order: 1 },
	event: {
		icon: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 2v4"/><path d="M16 2v4"/>',
		order: 2, detail: 'compact', split: true
	},
	card: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7h8"/><path d="M8 11h4"/>',
		order: 3, detail: 'compact', split: true
	},
	bookmark: {
		icon: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
		order: 4, detail: 'compact', caption: true
	},
	model: {
		icon: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
		order: 5, detail: 'compact', caption: true
	},
	collection: {
		icon: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
		order: 6
	},
	tag: {
		icon: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
		order: 7
	},
	media: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4Z"/>',
		layout: 'poster', order: 8
	},
	// Albums, artists, songs and playlists: media's look, in compact cards.
	music: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4Z"/>',
		layout: 'tracks', order: 8
	},
	// No glyph of its own today: a video without a thumbnail shows the file icon.
	video: { layout: 'video', order: 9 },
	photo: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
		layout: 'grid', order: 10
	},
	recipe: {
		icon: '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
		detail: 'hero'
	},
	article: {
		icon: '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>',
		detail: 'icon'
	},
	// GitHub and Gitea rows: the glyph says what it is and its state, `meta.color` the state too.
	repo: {
		split: true,
		icon: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>'
	},
	issue: {
		split: true,
		icon: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
		states: {
			Closed: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'
		}
	},
	pr: {
		split: true,
		icon: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M6 9v12"/>',
		states: {
			Merged: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
			Closed: '<circle cx="6" cy="6" r="3"/><path d="M6 9v12"/><path d="m21 3-6 6"/><path d="m21 9-6-6"/><path d="M18 11.5V15"/><circle cx="18" cy="18" r="3"/>'
		}
	},
	other: {}
};

/** The row for a kind, `other` for an unknown or missing one. */
export function resultType(kind) {
	return { ...DEFAULTS, ...RESULT_TYPES[kind] };
}

/** The glyph for a kind in a state: the state's own if the type has one, else the type's. */
export function resultIcon(kind, status) {
	const type = resultType(kind);
	return type.states?.[status] || type.icon;
}
