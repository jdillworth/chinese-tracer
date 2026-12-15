/** Cell sizes are in layout units (points on iOS, dp on Android). 72 is about half an inch on a tablet. */
export const MIN_CELL_SIZE = 72;
export const DEFAULT_CELL_SIZE = 2 * MIN_CELL_SIZE;

/** Below this size, paper mode switches to settings that stay legible through paper. */
export function isSmallForPaper(cellSize: number) {
	return cellSize < 2 * MIN_CELL_SIZE;
}

export function cellGap(cellSize: number, paperSmall: boolean) {
	return Math.round(cellSize * (paperSmall ? 0.2 : 0.08));
}

export function clampCellSize(cellSize: number, maxCellSize: number) {
	return Math.min(Math.max(cellSize, MIN_CELL_SIZE), Math.max(maxCellSize, MIN_CELL_SIZE));
}

export type CellPosition = {line: number; index: number};
export type Page = CellPosition[][];

/**
 * Wraps lines of characters into rows that fit `width`, then groups rows into pages that fit `height`.
 * A line that wraps continues on the next row; every line starts a new row.
 */
export function layoutPages(lineLengths: readonly number[], size: {width: number; height: number}, cellSize: number, gap: number) {
	const columns = Math.max(1, Math.floor((size.width + gap) / (cellSize + gap)));
	const rowsPerPage = Math.max(1, Math.floor((size.height + gap) / (cellSize + gap)));
	const rows = lineLengths.flatMap((length, line) =>
		Array.from({length: Math.ceil(length / columns)}, (_, row) =>
			Array.from({length: Math.min(columns, length - row * columns)}, (_, column) => ({line, index: row * columns + column})),
		),
	);
	const pages: Page[] = [];
	for (let i = 0; i < rows.length; i += rowsPerPage) {
		pages.push(rows.slice(i, i + rowsPerPage));
	}
	return {columns, pages};
}
