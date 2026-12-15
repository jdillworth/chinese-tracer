import {extendStart, toCharacterBox} from './geometry';

test('extendStart moves the first point back along the first segment', () => {
	expect(
		extendStart(
			[
				[100, 500],
				[900, 500],
			],
			85,
		),
	).toEqual([
		[15, 500],
		[900, 500],
	]);
});

test('toCharacterBox maps a cell onto the 1024 box', () => {
	expect(toCharacterBox([150, 250], [100, 200], 100)).toEqual([512, 512]);
});
