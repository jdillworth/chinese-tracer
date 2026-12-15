import {parseText, practisableChars, segmentPinyin} from './text';

const hasStrokes = (char: string) => /\p{Script=Han}/u.test(char) && char !== '龘';

test('parseText keeps punctuation and line breaks and flags characters without strokes', () => {
	const units = parseText('你好！\r\nOK龘', hasStrokes);
	expect(units).toEqual([
		{kind: 'char', char: '你', practisable: true},
		{kind: 'char', char: '好', practisable: true},
		{kind: 'punctuation', char: '！'},
		{kind: 'lineBreak'},
		{kind: 'char', char: 'O', practisable: false},
		{kind: 'char', char: 'K', practisable: false},
		{kind: 'char', char: '龘', practisable: false},
	]);
	expect(practisableChars(units)).toEqual(['你', '好']);
});

test('emoji count as one unpractisable character', () => {
	expect(parseText('爱😀', hasStrokes)).toEqual([
		{kind: 'char', char: '爱', practisable: true},
		{kind: 'char', char: '😀', practisable: false},
	]);
});

const words: Record<string, string> = {
	银行: 'yín háng',
	行: 'xíng',
	银: 'yín',
	我: 'wǒ',
	去: 'qù',
	不行: 'bù xíng',
	不: 'bù',
};
const lookup = (word: string) => words[word];

test('segmentPinyin uses word context for characters with several readings', () => {
	expect(segmentPinyin('我去银行', lookup, 4)).toEqual(['wǒ', 'qù', 'yín', 'háng']);
	expect(segmentPinyin('不行', lookup, 4)).toEqual(['bù', 'xíng']);
});

test('segmentPinyin falls back to single characters and leaves unknown ones empty', () => {
	expect(segmentPinyin('行，A', lookup, 4)).toEqual(['xíng', undefined, undefined]);
});
