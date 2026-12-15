/** A point in the 1024×1024 character box (y down), or in screen units. */
export type Point = readonly [number, number];

export function distance(a: Point, b: Point) {
	'worklet';
	return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function pathLength(points: readonly Point[]) {
	'worklet';
	let length = 0;
	for (let i = 1; i < points.length; i++) {
		length += distance(points[i - 1], points[i]);
	}
	return length;
}

/** Resamples a polyline to `count` points evenly spaced along its length. */
export function resample(points: readonly Point[], count: number): Point[] {
	const total = pathLength(points);
	if (points.length < 2 || total === 0) {
		return Array.from({length: count}, () => points[0]);
	}
	const step = total / (count - 1);
	const result: Point[] = [points[0]];
	let segment = 1;
	let travelled = 0;
	for (let i = 1; i < count - 1; i++) {
		const target = i * step;
		while (travelled + distance(points[segment - 1], points[segment]) < target) {
			travelled += distance(points[segment - 1], points[segment]);
			segment++;
		}
		const [a, b] = [points[segment - 1], points[segment]];
		const t = (target - travelled) / distance(a, b);
		result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
	}
	result.push(points[points.length - 1]);
	return result;
}

export function cosineSimilarity(a: Point, b: Point) {
	const lengths = Math.hypot(...a) * Math.hypot(...b);
	return lengths === 0 ? 0 : (a[0] * b[0] + a[1] * b[1]) / lengths;
}

export function vector(from: Point, to: Point): Point {
	return [to[0] - from[0], to[1] - from[1]];
}

/** Discrete Fréchet distance between two polylines. */
export function frechetDistance(a: readonly Point[], b: readonly Point[]) {
	const table: number[][] = a.map(() => new Array<number>(b.length));
	for (let i = 0; i < a.length; i++) {
		for (let j = 0; j < b.length; j++) {
			const d = distance(a[i], b[j]);
			if (i === 0 && j === 0) {
				table[i][j] = d;
			} else if (i === 0) {
				table[i][j] = Math.max(table[i][j - 1], d);
			} else if (j === 0) {
				table[i][j] = Math.max(table[i - 1][j], d);
			} else {
				table[i][j] = Math.max(Math.min(table[i - 1][j], table[i - 1][j - 1], table[i][j - 1]), d);
			}
		}
	}
	return table[a.length - 1][b.length - 1];
}

/** Maps a point from a square cell on screen into the 1024 character box. */
export function toCharacterBox(point: Point, cellOrigin: Point, cellSize: number): Point {
	'worklet';
	const scale = 1024 / cellSize;
	return [(point[0] - cellOrigin[0]) * scale, (point[1] - cellOrigin[1]) * scale];
}

/**
 * Moves a median's first point back along its first segment. Medians start inside the stroke outline,
 * so a brush drawn along them would leave the stroke's start uncovered (Hanzi Writer does the same).
 */
export function extendStart(points: readonly Point[], amount: number): Point[] {
	const [first, second] = points;
	const length = distance(first, second);
	if (length === 0) {
		return [...points];
	}
	const start: Point = [first[0] - ((second[0] - first[0]) * amount) / length, first[1] - ((second[1] - first[1]) * amount) / length];
	return [start, ...points.slice(1)];
}
