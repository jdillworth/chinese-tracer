import type {Point} from '../geometry';
import fixtures from './__fixtures__/strokes.json';
import {type Difficulty, matchStroke} from './strokeMatcher';

type Fixture = {char: string; medians: Point[][]; cases: {name: string; stroke: number; points: Point[]; outcome: string}[]};

const cases = (fixtures as unknown as Fixture[]).flatMap(({char, medians, cases}) => cases.map((c) => ({char, medians, ...c})));

function outcome(points: readonly Point[], medians: Point[][], stroke: number, difficulty: Difficulty = 1) {
	const result = matchStroke(points, medians, stroke, difficulty);
	return result.matches ? 'match' : result.reason;
}

test.each(cases)('$char stroke $stroke, $name → $outcome', (c) => {
	expect(outcome(c.points, c.medians, c.stroke)).toBe(c.outcome);
});

test('the reference median itself matches at every difficulty', () => {
	for (const {medians} of fixtures as unknown as Fixture[]) {
		medians.forEach((median, stroke) => {
			for (const difficulty of [1, 2, 3, 4] as const) {
				expect(outcome(median, medians, stroke, difficulty)).toBe('match');
			}
		});
	}
});

test('higher difficulty is stricter', () => {
	const medians: Point[][] = [
		[
			[100, 500],
			[900, 500],
		],
	];
	const shifted: Point[] = [
		[100, 735],
		[900, 735],
	];
	expect(outcome(shifted, medians, 0, 1)).toBe('match');
	expect(outcome(shifted, medians, 0, 4)).toBe('tooFarOff');
});

test('a tap is not a stroke', () => {
	const medians: Point[][] = [
		[
			[100, 500],
			[900, 500],
		],
	];
	expect(outcome([[500, 500]], medians, 0)).toBe('tooFarOff');
	expect(
		outcome(
			[
				[500, 500],
				[500, 500],
			],
			medians,
			0,
		),
	).toBe('tooFarOff');
});
