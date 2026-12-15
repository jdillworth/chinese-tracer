// Stroke checks follow the approach of Hanzi Writer's strokeMatches
// (https://github.com/chanind/hanzi-writer, MIT License, Copyright (c) 2014 David Chanin).
import {cosineSimilarity, distance, frechetDistance, pathLength, type Point, resample, vector} from '../geometry';

export type Difficulty = 1 | 2 | 3 | 4;

export type MatcherConfig = {
	/** Resampled points per stroke. */
	sampleCount: number;
	/** Max distance between the user's and the median's start points, and end points (1024 box). */
	startEndDistance: number;
	/** Max mean distance from the user's points to the nearest point of the median. */
	averageDistance: number;
	/** Min cosine similarity of the start→end vectors, and of the average segment direction. */
	minDirectionSimilarity: number;
	/** Strokes shorter than this skip the per-segment direction check. */
	shortStrokeLength: number;
	/** Min user length / median length. */
	minLengthRatio: number;
	/** Max Fréchet distance between the two shapes after aligning starts, as a share of the median's length. */
	maxShapeDistance: number;
	/** Thresholds are multiplied (or divided, for minimums) by this. Higher levels are stricter. */
	leniency: Record<Difficulty, number>;
	/** A wrong stroke clears the character's ink. */
	restartOnMistake: boolean;
};

export const DEFAULT_MATCHER_CONFIG: MatcherConfig = {
	sampleCount: 24,
	startEndDistance: 250,
	averageDistance: 300,
	minDirectionSimilarity: 0,
	shortStrokeLength: 150,
	minLengthRatio: 0.35,
	maxShapeDistance: 0.45,
	leniency: {1: 1.15, 2: 1.05, 3: 0.95, 4: 0.9},
	restartOnMistake: true,
};

export type MismatchReason = 'wrongDirection' | 'wrongOrder' | 'tooFarOff';
export type StrokeResult = {matches: true} | {matches: false; reason: MismatchReason};

/** Checks one drawn stroke (in the 1024 box) against stroke `expected` of a character. */
export function matchStroke(
	userPoints: readonly Point[],
	medians: readonly (readonly Point[])[],
	expected: number,
	difficulty: Difficulty,
	config = DEFAULT_MATCHER_CONFIG,
): StrokeResult {
	const leniency = config.leniency[difficulty];
	if (userPoints.length < 2 || pathLength(userPoints) === 0) {
		return {matches: false, reason: 'tooFarOff'};
	}
	const fitWith = (median: readonly Point[]) => fit(userPoints, median, leniency, config);
	const expectedFit = fitWith(medians[expected]);
	// Like Hanzi Writer, a stroke that fits a later stroke better is that later stroke drawn too early.
	const betterLater = medians.slice(expected + 1).some((median) => {
		const laterFit = fitWith(median);
		return laterFit !== null && (expectedFit === null || laterFit < expectedFit);
	});
	if (betterLater) {
		return {matches: false, reason: 'wrongOrder'};
	}
	if (expectedFit !== null) {
		return {matches: true};
	}
	if (fit([...userPoints].reverse(), medians[expected], leniency, config) !== null) {
		return {matches: false, reason: 'wrongDirection'};
	}
	return {matches: false, reason: medians.some((median) => fitWith(median) !== null) ? 'wrongOrder' : 'tooFarOff'};
}

/** The mean distance from the user's stroke to the median if every check passes, otherwise null. */
function fit(userPoints: readonly Point[], median: readonly Point[], leniency: number, config: MatcherConfig) {
	const user = resample(userPoints, config.sampleCount);
	const target = resample(median, config.sampleCount);
	const targetLength = Math.max(pathLength(target), 1);
	const startEnd = config.startEndDistance * leniency;

	if (distance(user[0], target[0]) > startEnd || distance(user[user.length - 1], target[target.length - 1]) > startEnd) {
		return null;
	}
	const meanDistance = user.reduce((sum, p) => sum + Math.min(...target.map((t) => distance(p, t))), 0) / user.length;
	if (meanDistance > config.averageDistance * leniency) {
		return null;
	}
	const minSimilarity = config.minDirectionSimilarity;
	if (cosineSimilarity(vector(user[0], user[user.length - 1]), vector(target[0], target[target.length - 1])) < minSimilarity) {
		return null;
	}
	// Dots are too short for the wobble of a hand-drawn line to say anything about direction.
	if (targetLength > config.shortStrokeLength && averageSegmentSimilarity(user, target) < minSimilarity) {
		return null;
	}
	if (((pathLength(user) + 25) / (targetLength + 25)) * leniency < config.minLengthRatio) {
		return null;
	}
	return shapeDistance(user, target) / targetLength <= config.maxShapeDistance * leniency ? meanDistance : null;
}

/** Mean cosine similarity of matching segments of two equally resampled polylines. */
function averageSegmentSimilarity(a: readonly Point[], b: readonly Point[]) {
	let total = 0;
	for (let i = 1; i < a.length; i++) {
		total += cosineSimilarity(vector(a[i - 1], a[i]), vector(b[i - 1], b[i]));
	}
	return total / (a.length - 1);
}

/** Fréchet distance after moving the user's stroke so both start at the same point. */
function shapeDistance(user: readonly Point[], target: readonly Point[]) {
	const [dx, dy] = vector(user[0], target[0]);
	return frechetDistance(
		user.map(([x, y]): Point => [x + dx, y + dy]),
		target,
	);
}
