export type TextUnit =
	| {kind: 'char'; char: string; practisable: boolean}
	| {kind: 'punctuation'; char: string}
	| {kind: 'lineBreak'};

const PUNCTUATION_OR_SPACE = /^[\p{P}\p{Zs}]$/u;

/** Splits text into characters, keeping punctuation and line breaks for display. */
export function parseText(text: string, hasStrokes: (char: string) => boolean): TextUnit[] {
	return Array.from(text.replace(/\r\n?/g, '\n')).map((char): TextUnit => {
		if (char === '\n') {
			return {kind: 'lineBreak'};
		}
		if (PUNCTUATION_OR_SPACE.test(char)) {
			return {kind: 'punctuation', char};
		}
		return {kind: 'char', char, practisable: hasStrokes(char)};
	});
}

export function practisableChars(units: readonly TextUnit[]) {
	return units.flatMap((unit) => (unit.kind === 'char' && unit.practisable ? [unit.char] : []));
}

export type WordLookup = (word: string) => string | undefined;

/**
 * Pinyin for each character of `text`, by greedy longest-match against the dictionary.
 * `lookup` returns a word's syllables separated by spaces. Characters the dictionary
 * doesn't know get undefined.
 */
export function segmentPinyin(text: string, lookup: WordLookup, maxWordLength: number) {
	const chars = Array.from(text);
	const pinyin: (string | undefined)[] = [];
	let i = 0;
	while (i < chars.length) {
		let matched = false;
		for (let length = Math.min(maxWordLength, chars.length - i); length > 0; length--) {
			const syllables = lookup(chars.slice(i, i + length).join(''))?.split(' ');
			if (syllables?.length === length) {
				pinyin.push(...syllables);
				i += length;
				matched = true;
				break;
			}
		}
		if (!matched) {
			pinyin.push(undefined);
			i++;
		}
	}
	return pinyin;
}
