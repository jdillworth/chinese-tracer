import type {Difficulty} from './matching/strokeMatcher';

export const DIFFICULTY_MULTIPLIER: Record<Difficulty, number> = {1: 1, 2: 1.5, 3: 2.5, 4: 4};
const BASE_POINTS = 10;
const STREAK_BONUS = 0.1;
const MAX_STREAK_BONUS = 1;

export type ScoreState = {
	score: number;
	/** Consecutive characters completed without a mistake or a peek. */
	streak: number;
};

export type ScoreEvent =
	| {type: 'completed'; difficulty: Difficulty; peeked: boolean}
	| {type: 'mistake'};

export const INITIAL_SCORE: ScoreState = {score: 0, streak: 0};

export function characterPoints(difficulty: Difficulty, streak: number) {
	return BASE_POINTS * DIFFICULTY_MULTIPLIER[difficulty] * (1 + Math.min(streak * STREAK_BONUS, MAX_STREAK_BONUS));
}

export function scoreReducer(state: ScoreState, event: ScoreEvent): ScoreState {
	switch (event.type) {
		case 'mistake':
			return {...state, streak: 0};
		case 'completed':
			if (event.peeked) {
				return {...state, streak: 0};
			}
			return {
				score: state.score + Math.round(characterPoints(event.difficulty, state.streak)),
				streak: state.streak + 1,
			};
	}
}
