import type {SQLiteDatabase} from 'expo-sqlite';

import {hanziFor} from './components/TriLabel';
import {getContentItem, getContentItems, getHskCharacters} from './data/hanzi';
import type {Label} from './labels';
import type {Settings} from './settings';

export type PracticeParams =
	{source: 'hsk'; level: string; index: string} | {source: 'content'; id: string} | {source: 'custom'; text: string};

/** What a Practice screen shows: a title, the text, and where Previous / Next go beyond the text. */
export type PracticeItem = {
	label: Label;
	text: string;
	previous?: Partial<PracticeParams>;
	next?: Partial<PracticeParams>;
};

export function resolvePracticeItem(db: SQLiteDatabase, params: PracticeParams, settings: Settings): PracticeItem {
	switch (params.source) {
		case 'hsk': {
			const chars = getHskCharacters(db, settings.hskVersion, Number(params.level), settings.script, settings.hskSort);
			const index = Number(params.index);
			const row = chars[index];
			if (!row) {
				throw new Error(`No HSK ${settings.hskVersion} level ${params.level} character at ${index}`);
			}
			return {
				label: {hanzi: row.char, hanziTrad: row.char, pinyin: row.pinyin ?? '', en: row.definition?.split(';')[0] ?? ''},
				text: row.char,
				previous: index > 0 ? {index: String(index - 1)} : undefined,
				next: index < chars.length - 1 ? {index: String(index + 1)} : undefined,
			};
		}
		case 'content': {
			const item = getContentItem(db, params.id);
			const siblings = getContentItems(db, item.category, item.subcategory ?? undefined);
			const index = siblings.findIndex((sibling) => sibling.id === item.id);
			return {
				label: {...item, en: item.english},
				text: hanziFor(item, settings.script),
				previous: index > 0 ? {id: siblings[index - 1].id} : undefined,
				next: index < siblings.length - 1 ? {id: siblings[index + 1].id} : undefined,
			};
		}
		case 'custom': {
			// Custom text is practised in the script it was typed in.
			const firstLine = params.text.split('\n')[0];
			return {label: {hanzi: firstLine, hanziTrad: firstLine, pinyin: '', en: ''}, text: params.text};
		}
	}
}
