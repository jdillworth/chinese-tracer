import {INITIAL_SCORE, type ScoreEvent, scoreReducer} from './scoring';

const play = (...events: ScoreEvent[]) => events.reduce(scoreReducer, INITIAL_SCORE);
const completed = (difficulty: 1 | 2 | 3 | 4, peeked = false): ScoreEvent => ({type: 'completed', difficulty, peeked});

test('a completed character earns 10 × the difficulty multiplier', () => {
	expect(play(completed(1)).score).toBe(10);
	expect(play(completed(2)).score).toBe(15);
	expect(play(completed(3)).score).toBe(25);
	expect(play(completed(4)).score).toBe(40);
});

test('each clean character before this one adds 10%', () => {
	expect(play(completed(1), completed(1), completed(1)).score).toBe(10 + 11 + 12);
});

test('the streak bonus stops at +100%', () => {
	const state = play(...Array.from({length: 15}, () => completed(1)));
	expect(state.score - play(...Array.from({length: 14}, () => completed(1))).score).toBe(20);
});

test('a mistake resets the streak', () => {
	expect(play(completed(1), completed(1), {type: 'mistake'}, completed(1)).score).toBe(10 + 11 + 10);
});

test('a peek earns nothing and resets the streak', () => {
	expect(play(completed(4), completed(4, true)).score).toBe(40);
	expect(play(completed(1), completed(1, true), completed(1)).score).toBe(20);
});
