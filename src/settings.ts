import Storage from 'expo-sqlite/kv-store';
import {useSyncExternalStore} from 'react';

import type {Difficulty} from './core/matching/strokeMatcher';
import type {Playback} from './core/strokeAnimation';
import {DEFAULT_CELL_SIZE} from './core/tracingLayout';

export type Script = 'simplified' | 'traditional';
export type HskVersion = '3.0' | '2.0';
export type LabelLine = 'hanzi' | 'pinyin' | 'english';

export type Settings = {
	script: Script;
	hskVersion: HskVersion;
	hskSort: 'syllabus' | 'strokes';
	labelLines: Record<LabelLine, boolean>;
	cellSize: number;
	/** Unset until the user picks one, so reduce-motion can default it to still. */
	playback: Playback | null;
	guideGrid: boolean;
	strokeNumbers: boolean;
	invert: boolean;
	/** Paper mode thinning at small sizes: 0 (none) to 3. */
	strokeWeight: number;
	difficulty: Difficulty;
	/** Once a stylus touches the canvas, ignore fingers for the rest of the session. */
	stylusOnly: boolean;
	/** Completions before moving to the next character; 0 means wait for Next. */
	autoAdvance: 0 | 1 | 3 | 5 | 10;
};

const DEFAULTS: Settings = {
	script: 'simplified',
	hskVersion: '3.0',
	hskSort: 'syllabus',
	labelLines: {hanzi: true, pinyin: true, english: true},
	cellSize: DEFAULT_CELL_SIZE,
	playback: null,
	guideGrid: true,
	strokeNumbers: false,
	invert: false,
	strokeWeight: 1,
	difficulty: 1,
	stylusOnly: true,
	autoAdvance: 0,
};

const KEY = 'settings';
const listeners = new Set<() => void>();
let current: Settings = {...DEFAULTS, ...JSON.parse(Storage.getItemSync(KEY) ?? '{}')};

export function updateSettings(change: Partial<Settings>) {
	current = {...current, ...change};
	Storage.setItemSync(KEY, JSON.stringify(current));
	listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useSettings() {
	return useSyncExternalStore(subscribe, () => current);
}
