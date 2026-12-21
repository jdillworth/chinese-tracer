import {clampCellSize, layoutPages, MIN_CELL_SIZE} from './tracingLayout';

test('lines wrap to the columns that fit and each line starts a new row', () => {
	const {columns, pages} = layoutPages([5, 2], {width: 330, height: 1000}, 100, 10);
	expect(columns).toBe(3);
	expect(pages).toEqual([
		[
			[
				{line: 0, index: 0},
				{line: 0, index: 1},
				{line: 0, index: 2},
			],
			[
				{line: 0, index: 3},
				{line: 0, index: 4},
			],
			[
				{line: 1, index: 0},
				{line: 1, index: 1},
			],
		],
	]);
});

test('rows that do not fit the height go on further pages', () => {
	const {pages} = layoutPages([7], {width: 210, height: 210}, 100, 10);
	expect(pages.map((page) => page.length)).toEqual([2, 2]);
});

test('one cell always fits, even when the cell is bigger than the space', () => {
	const {columns, pages} = layoutPages([2], {width: 50, height: 50}, 100, 10);
	expect(columns).toBe(1);
	expect(pages).toHaveLength(2);
});

test('cell size stays between the minimum and the available width', () => {
	expect(clampCellSize(10, 800)).toBe(MIN_CELL_SIZE);
	expect(clampCellSize(1000, 800)).toBe(800);
});
