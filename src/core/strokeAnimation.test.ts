import {sequenceTimings, strokeProgress} from './strokeAnimation';

const horizontal = [
	[0, 500],
	[900, 500],
] as const;
const vertical = [
	[500, 0],
	[500, 900],
] as const;

test('strokes draw one after another within a character', () => {
	const {timings} = sequenceTimings([[horizontal, vertical]], 'together');
	const [first, second] = timings[0].strokes;
	expect(first.duration).toBe(500);
	expect(second.start).toBeGreaterThan(first.start + first.duration);
	expect(strokeProgress(first.duration / 2, timings[0], 0)).toBeCloseTo(0.5);
	expect(strokeProgress(first.duration / 2, timings[0], 1)).toBe(0);
	expect(strokeProgress(second.start + second.duration, timings[0], 1)).toBe(1);
});

test('together starts every character at once; sequential starts each after the one before', () => {
	const together = sequenceTimings([[horizontal], [horizontal]], 'together');
	const sequential = sequenceTimings([[horizontal], [horizontal]], 'sequential');
	expect(together.timings.map((t) => t.offset)).toEqual([0, 0]);
	expect(sequential.timings[1].offset).toBeGreaterThan(500);
	expect(sequential.loopDuration).toBeGreaterThan(together.loopDuration);
});
