import {pathLength, type Point} from './geometry';

/** Timing in ms. Draw speed matches Hanzi Writer's default (stroke duration = (length + 600) / 3). */
const PAUSE_BETWEEN_STROKES = 300;
const HOLD_AT_END = 1200;

export type StrokeTiming = {start: number; duration: number};
export type CharacterTiming = {offset: number; strokes: StrokeTiming[]};
export type Playback = 'together' | 'sequential' | 'static';

function strokeTimings(medians: readonly (readonly Point[])[]) {
	let time = 0;
	return medians.map((median) => {
		const timing = {start: time, duration: (pathLength(median) + 600) / 3};
		time += timing.duration + PAUSE_BETWEEN_STROKES;
		return timing;
	});
}

function drawEnd(strokes: readonly StrokeTiming[]) {
	const last = strokes[strokes.length - 1];
	return last ? last.start + last.duration : 0;
}

/** When each character starts and each stroke draws in, plus the length of one loop. */
export function sequenceTimings(characters: readonly (readonly (readonly Point[])[])[], playback: Exclude<Playback, 'static'>) {
	let offset = 0;
	let loopDuration = 0;
	const timings = characters.map((medians): CharacterTiming => {
		const strokes = strokeTimings(medians);
		const timing = {offset: playback === 'sequential' ? offset : 0, strokes};
		offset += drawEnd(strokes) + PAUSE_BETWEEN_STROKES;
		loopDuration = Math.max(loopDuration, timing.offset + drawEnd(strokes));
		return timing;
	});
	return {timings, loopDuration: loopDuration + HOLD_AT_END};
}

/** How much of a stroke is drawn (0–1) at `time` ms into the loop. */
export function strokeProgress(time: number, character: CharacterTiming, strokeIndex: number) {
	'worklet';
	const stroke = character.strokes[strokeIndex];
	return Math.min(Math.max((time - character.offset - stroke.start) / stroke.duration, 0), 1);
}
