import {vector} from './geometry';
import {smoothPenPath} from './penPath';

test('rounds gentle turns with a shared tangent through the original point', () => {
	const points = [[0, 0], [50, 0], [80, 30]] as const;
	const {start, segments} = smoothPenPath(points)!;
	expect(start).toEqual(points[0]);
	expect(segments.map(({end}) => end)).toEqual(points.slice(1));
	const entering = vector(segments[0].controls![1], points[1]);
	const leaving = vector(points[1], segments[1].controls![0]);
	expect(entering[0] * leaving[1] - entering[1] * leaving[0]).toBeCloseTo(0, 8);
	expect(entering[0] * leaving[0] + entering[1] * leaving[1]).toBeGreaterThan(0);
});

test('keeps square corners as exact turns', () => {
	const points = [[0, 0], [50, 0], [50, 50]] as const;
	expect(smoothPenPath(points)).toEqual({start: points[0], segments: [{end: points[1]}, {end: points[2]}]});
});

test('removes duplicate points without losing straight strokes or dots', () => {
	expect(smoothPenPath([])).toBeNull();
	expect(smoothPenPath([[0, 0], [0, 0], [50, 0]])).toEqual({start: [0, 0], segments: [{end: [50, 0]}]});
	expect(smoothPenPath([[0, 0]])).toEqual({start: [0, 0], segments: [{end: [0.01, 0]}]});
});
