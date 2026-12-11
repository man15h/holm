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
//           lead, since a search on a home dashboard is most often for a paper.
//           The user's own kinds stay under 100, so every one of them sits
//           above Movies & TV, YouTube, photos and articles
//   detail  the art under the detail view's title: poster, compact (none
//           without a thumbnail, a page with one), icon (none: the
//           thumbnail is the title's icon, a feed's) or hero (the dish
//           photo: a recipe)
//   view    the detail view's shape, so it says what was opened: task (the
//           text, with a pane of state, people and dates), cover (the art
//           beside the title and its buttons, the body under both, a pane
//           of rows beside the body when there are two, three for a
//           poster; fewer follow a poster's text), viewer (the picture or
//           file large, a slim pane beside it), reading (one readable
//           column) or event (a day tile beside the title, when and where
//           under it)
//   states  optional: a glyph per `meta.status` that replaces `icon` for a
//           result in that state, kept on a list row in place of the app's icon
//   name    what the result is: the word a list row shows at its right, and
//           the detail view's breadcrumb ("Gitea / Repository")
//   plain   how a section that isn't the user's own shows in a search across
//           every app: row (one row, or a line when no title holds a word
//           typed), few (up to three title matches, the rest a line) or line
//           (always one line that shows them in place). Scoped to the app it
//           shows in full
//   pane    a detail view outside task and viewer that still has a pane of
//           rows beside its text, as a task's does: a repository
//   tile    in a list section, its results lead as one row of picture tiles,
//           the name under each, above the section's rows: a picture
//           matched by its file name
//
// Every result with a link gets the three link buttons; it brings the rest
// itself (details, play, its `action`, search inside a `filter`), and all of
// them line up in BUTTONS order.

/** The buttons a result can have, in the order the ⌘K panel lists them. */
export const BUTTONS = ['details', 'play', 'search-inside', 'open', 'open-other-tab', 'copy-link', 'action'];

/**
 * The blocks a detail view is made of, in the order it shows them: `head`
 * under the title, `body` below the art, except `fields`, which fill the
 * pane on the right. Each shows these keys of an integration's `details`
 * reply (_types.js).
 *
 *   facts   `facts`, `pinned` and `rating` as one quiet line of text
 *   genres  `people` as name chips with initials, then `genres` as chips
 *   stats   `stats`, a row of labelled figures (a recipe's times)
 *   fields  `fields`, a label and value grid
 *   recipe  `recipe`: ingredients beside the steps, above them on a phone
 *   text    `markdown` or `html`, live boxes with `checklist`
 *   comments `comments`, a thread of names, times and text
 *   about   `tagline`, `overview` (its links clickable) and `cast`
 */
export const DETAIL_BLOCKS = { head: ['facts', 'genres', 'stats'], body: ['fields', 'recipe', 'text', 'comments', 'about'] };

/** The options a search section may set, and nothing else. contract.js checks them. */
export const SEARCH_OPTIONS = ['label', 'kind', 'shelf', 'only', 'delay', 'filters', 'failMessage', 'query'];

/** What a row leaves out: a list, sorted after the other own kinds, with the poster detail and the file glyph. */
export const DEFAULTS = {
	icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
	layout: 'list',
	order: 99,
	detail: 'poster',
	view: 'reading'
};

/** @type {Record<string, { name?: string, icon?: string, states?: Record<string, string>, layout?: string, order?: number, detail?: 'poster'|'compact'|'icon'|'hero', view?: 'task'|'cover'|'viewer'|'reading'|'event', plain?: 'row'|'few'|'line', tile?: boolean, pane?: boolean }>} */
export const RESULT_TYPES = {
	document: { name: 'Document',
		icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
		order: 0, detail: 'compact', view: 'viewer'
	},
	// A note (a memo) is text, not a file: no file stage, one column.
	note: { name: 'Note',
		icon: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
		order: 0, detail: 'compact'
	},
	file: { name: 'File', order: 1, view: 'viewer' },
	// A file app's pictures and folders. They share `file`'s place, so a
	// section whose first result is one still sorts with the files.
	image: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
		name: 'Image', order: 1, view: 'viewer', tile: true
	},
	folder: {
		icon: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
		name: 'Folder', order: 1
	},
	event: { name: 'Event',
		icon: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 2v4"/><path d="M16 2v4"/>',
		order: 2, detail: 'compact', view: 'event'
	},
	card: { name: 'Card',
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7h8"/><path d="M8 11h4"/>',
		order: 3, detail: 'compact', view: 'task'
	},
	bookmark: { name: 'Bookmark',
		icon: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
		order: 4, detail: 'compact', view: 'task'
	},
	model: { name: 'Model',
		icon: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
		order: 5, detail: 'compact', view: 'cover'
	},
	collection: { name: 'Collection',
		icon: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
		order: 6
	},
	tag: { name: 'Tag',
		icon: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
		order: 7
	},
	media: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4Z"/>',
		layout: 'poster', order: 100, view: 'cover'
	},
	// Albums, artists, songs and playlists: media's look, in compact cards.
	music: {
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4Z"/>',
		layout: 'tracks', order: 100, view: 'cover'
	},
	// No glyph of its own today: a video without a thumbnail shows the file icon.
	video: { name: 'Video', layout: 'video', order: 101, plain: 'row' },
	photo: { name: 'Photo',
		icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
		layout: 'grid', order: 102, view: 'viewer', plain: 'line'
	},
	recipe: { name: 'Recipe',
		icon: '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
		detail: 'hero', view: 'cover'
	},
	article: { name: 'Article',
		icon: '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>',
		order: 103, detail: 'icon', plain: 'few'
	},
	// GitHub and Gitea rows: the glyph says what it is and its state, `meta.color` the state too.
	repo: { name: 'Repository', pane: true,
		icon: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>'
	},
	issue: { name: 'Issue', view: 'task',
		icon: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
		states: {
			Closed: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'
		}
	},
	pr: { name: 'Pull request', view: 'task',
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
