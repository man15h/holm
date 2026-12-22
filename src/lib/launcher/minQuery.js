// How much has to be typed before the connected apps are asked. One or two
// Latin letters mostly filter the app grid, and match too much elsewhere.
// Scripts written without spaces, and Korean, say a whole word in one or two
// characters (山, 산), so one is enough there.

export const MIN_QUERY_LENGTH = 3;

const SHORT_WORD_SCRIPTS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

export function isLongEnough(query) {
	const q = (query || '').trim();
	return q.length >= MIN_QUERY_LENGTH || SHORT_WORD_SCRIPTS.test(q);
}
