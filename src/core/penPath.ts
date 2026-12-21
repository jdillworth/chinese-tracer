import {distance, vector, type Point} from './geometry';

type PenSegment = {end: Point; controls?: readonly [Point, Point]};
const CORNER_COSINE = Math.cos((65 * Math.PI) / 180);

function direction(from: Point, to: Point): Point {
	const [x, y] = vector(from, to);
	const length = Math.hypot(x, y);
	return [x / length, y / length];
}

function offset(point: Point, tangent: Point, amount: number): Point {
	return [point[0] + tangent[0] * amount, point[1] + tangent[1] * amount];
}

/** Interpolate guide points for display only. Sharp turns keep their separate incoming and outgoing directions. */
export function smoothPenPath(points: readonly Point[]): {start: Point; segments: PenSegment[]} | null {
	const vertices = points.filter((point, i) => i === 0 || distance(points[i - 1], point) > 0);
	if (vertices.length === 0) {
		return null;
	}
	const start = vertices[0];
	if (vertices.length === 1) {
		// A nonzero path keeps round-capped dots visible and trimmable.
		return {start, segments: [{end: [start[0] + 0.01, start[1]]}]};
	}

	const lengths = vertices.slice(1).map((point, i) => distance(vertices[i], point));
	const directions = vertices.slice(1).map((point, i) => direction(vertices[i], point));
	const tangents = vertices.map((_, i): Point | null => {
		if (i === 0 || i === vertices.length - 1) {
			return null;
		}
		const [inX, inY] = directions[i - 1];
		const [outX, outY] = directions[i];
		if (inX * outX + inY * outY < CORNER_COSINE) {
			return null;
		}
		const length = Math.hypot(inX + outX, inY + outY);
		return [(inX + outX) / length, (inY + outY) / length];
	});

	const segments = vertices.slice(1).map((end, i): PenSegment => {
		const from = vertices[i];
		const incoming = tangents[i];
		const outgoing = tangents[i + 1];
		if (!incoming && !outgoing) {
			return {end};
		}
		// Shorten handles beside closely spaced points so the curve cannot loop back along this segment.
		const length = lengths[i];
		const first = Math.min(length, lengths[i - 1] ?? length) / 3;
		const last = Math.min(length, lengths[i + 1] ?? length) / 3;
		return {
			end,
			controls: [offset(from, incoming ?? directions[i], first), offset(end, outgoing ?? directions[i], -last)],
		};
	});
	return {start, segments};
}
