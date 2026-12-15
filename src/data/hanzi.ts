import type {SQLiteDatabase} from 'expo-sqlite';

import type {Point} from '../core/geometry';
import type {HskVersion, Script} from '../settings';

export type StrokeData = {outline: string; median: Point[]};
export type CharacterInfo = {pinyin: string | null; definition: string | null; strokeCount: number};
export type HskLevel = {level: number; levelMax: number; count: number};
export type HskCharacter = {char: string; pinyin: string | null; definition: string | null};
export type ContentItem = {
	id: string;
	category: 'sign' | 'note';
	subcategory: string | null;
	hanzi: string;
	hanziTrad: string;
	pinyin: string;
	english: string;
	artAsset: string | null;
};

const strokeCache = new Map<string, StrokeData[]>();

export function getStrokes(db: SQLiteDatabase, char: string) {
	let strokes = strokeCache.get(char);
	if (!strokes) {
		strokes = db
			.getAllSync<{outline: string; median: string}>(
				'SELECT outline_path AS outline, median_json AS median FROM strokes WHERE char = ? ORDER BY idx',
				char,
			)
			.map((row) => ({outline: row.outline, median: JSON.parse(row.median)}));
		strokeCache.set(char, strokes);
	}
	return strokes;
}

export function hasStrokes(db: SQLiteDatabase, char: string) {
	return getStrokes(db, char).length > 0;
}

export function getCharacter(db: SQLiteDatabase, char: string) {
	return db.getFirstSync<CharacterInfo>('SELECT pinyin, definition, stroke_count AS strokeCount FROM characters WHERE char = ?', char);
}

/** The handwriting list for HSK 3.0; HSK 2.0 only has a recognition list. */
function hskList(version: HskVersion) {
	return version === '3.0' ? 'handwriting' : 'recognition';
}

export function getHskLevels(db: SQLiteDatabase, version: HskVersion) {
	return db.getAllSync<HskLevel>(
		'SELECT level, level_max AS levelMax, COUNT(*) AS count FROM hsk WHERE version = ? AND list = ? GROUP BY level ORDER BY level',
		version,
		hskList(version),
	);
}

/** HSK 3.0 groups some levels into bands, such as 1–2 and 7–9. */
export function hskLevelName({level, levelMax}: Pick<HskLevel, 'level' | 'levelMax'>) {
	return levelMax > level ? `${level}–${levelMax}` : String(level);
}

/** One entry per character form, so a simplified character with two traditional forms gets two cells. */
export function getHskCharacters(db: SQLiteDatabase, version: HskVersion, level: number, script: Script, sort: 'syllabus' | 'strokes') {
	const form = script === 'traditional' ? 't.trad' : 'h.char';
	return db.getAllSync<HskCharacter>(
		`SELECT ${form} AS char, c.pinyin, c.definition
		FROM hsk h JOIN hsk_trad t ON t.char = h.char JOIN characters c ON c.char = ${form}
		WHERE h.version = ? AND h.list = ? AND h.level = ?
		GROUP BY ${form}
		ORDER BY ${sort === 'strokes' ? 'c.stroke_count, ' : ''}h.sort, t.sort`,
		version,
		hskList(version),
		level,
	);
}

const CONTENT_COLUMNS = 'id, category, subcategory, hanzi, hanzi_trad AS hanziTrad, pinyin, english, art_asset AS artAsset';

export function getContentItems(db: SQLiteDatabase, category: ContentItem['category'], subcategory?: string) {
	return db.getAllSync<ContentItem>(
		`SELECT ${CONTENT_COLUMNS} FROM content_items WHERE category = ? AND (? IS NULL OR subcategory = ?) ORDER BY sort`,
		category,
		subcategory ?? null,
		subcategory ?? null,
	);
}

export function getContentItem(db: SQLiteDatabase, id: string) {
	const item = db.getFirstSync<ContentItem>(`SELECT ${CONTENT_COLUMNS} FROM content_items WHERE id = ?`, id);
	if (!item) {
		throw new Error(`No content item with id "${id}" in hanzi.sqlite`);
	}
	return item;
}

/** A word's pinyin as space-separated syllables, in either script, falling back to a single character's reading. */
export function lookupPinyin(db: SQLiteDatabase, word: string) {
	const row = db.getFirstSync<{pinyin: string}>(
		'SELECT pinyin FROM words WHERE simplified = ?1 OR traditional = ?1 ORDER BY rowid LIMIT 1',
		word,
	);
	if (row || Array.from(word).length > 1) {
		return row?.pinyin;
	}
	return getCharacter(db, word)?.pinyin ?? undefined;
}

export const MAX_WORD_LENGTH = 8;
