import {openDatabaseSync} from 'expo-sqlite';

import type {Difficulty} from '../core/matching/strokeMatcher';

/** Progress and saved custom texts. Progress is per character form, so 爱 and 愛 count separately. */
const db = openDatabaseSync('user.sqlite');

const MIGRATIONS = [
	`CREATE TABLE progress(char TEXT PRIMARY KEY, times_completed INT NOT NULL, best_level INT NOT NULL, last_practised INT NOT NULL);
	CREATE TABLE custom_texts(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL UNIQUE, saved_at INT NOT NULL);
	CREATE TABLE sessions(id INTEGER PRIMARY KEY AUTOINCREMENT, started_at INT NOT NULL, ended_at INT NOT NULL, score INT NOT NULL, characters_completed INT NOT NULL);`,
];

const {user_version: schemaVersion} = db.getFirstSync<{user_version: number}>('PRAGMA user_version')!;
MIGRATIONS.slice(schemaVersion).forEach((migration, i) => {
	db.withTransactionSync(() => {
		db.execSync(migration);
		db.execSync(`PRAGMA user_version = ${schemaVersion + i + 1}`);
	});
});

const SAVED_TEXTS = 20;

export function recordCompletion(char: string, level: Difficulty) {
	db.runSync(
		`INSERT INTO progress VALUES (?1, 1, ?2, ?3)
		ON CONFLICT(char) DO UPDATE SET times_completed = times_completed + 1, best_level = MAX(best_level, ?2), last_practised = ?3`,
		char,
		level,
		Date.now(),
	);
}

/** Best difficulty cleared for each practised character in `chars`. */
export function getBestLevels(chars: readonly string[]) {
	const rows = db.getAllSync<{char: string; bestLevel: Difficulty}>(
		`SELECT char, best_level AS bestLevel FROM progress WHERE char IN (SELECT value FROM json_each(?))`,
		JSON.stringify(chars),
	);
	return new Map(rows.map((row) => [row.char, row.bestLevel]));
}

export function saveSession(startedAt: number, score: number, charactersCompleted: number) {
	db.runSync(
		'INSERT INTO sessions (started_at, ended_at, score, characters_completed) VALUES (?, ?, ?, ?)',
		startedAt,
		Date.now(),
		score,
		charactersCompleted,
	);
}

export type SavedText = {id: number; text: string};

export function getSavedTexts() {
	return db.getAllSync<SavedText>('SELECT id, text FROM custom_texts ORDER BY saved_at DESC');
}

export function saveText(text: string) {
	db.withTransactionSync(() => {
		db.runSync('INSERT INTO custom_texts (text, saved_at) VALUES (?1, ?2) ON CONFLICT(text) DO UPDATE SET saved_at = ?2', text, Date.now());
		db.runSync('DELETE FROM custom_texts WHERE id NOT IN (SELECT id FROM custom_texts ORDER BY saved_at DESC LIMIT ?)', SAVED_TEXTS);
	});
}

export function deleteSavedText(id: number) {
	db.runSync('DELETE FROM custom_texts WHERE id = ?', id);
}
