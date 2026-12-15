import {Skia, type SkPath} from '@shopify/react-native-skia';

import {extendStart, type Point} from '../core/geometry';
import type {StrokeData} from './hanzi';

/** Brush width (in the 1024 box) wide enough to cover any stroke when clipped to its outline. */
export const BRUSH_WIDTH = 200;
const BRUSH_START_EXTENSION = 85;

export type GlyphStroke = {outline: SkPath; brush: SkPath; median: Point[]};

const cache = new WeakMap<StrokeData[], GlyphStroke[]>();

function polyline(points: readonly Point[]) {
	return Skia.Path.Polygon(
		points.map(([x, y]) => ({x, y})),
		false,
	);
}

/** Skia paths for a character's strokes, built once per character. */
export function glyphStrokes(strokes: StrokeData[]) {
	let glyph = cache.get(strokes);
	if (!glyph) {
		glyph = strokes.map((stroke) => {
			const outline = Skia.Path.MakeFromSVGString(stroke.outline);
			if (!outline) {
				throw new Error(`Couldn't parse stroke outline: ${stroke.outline.slice(0, 40)}…`);
			}
			return {outline, brush: polyline(extendStart(stroke.median, BRUSH_START_EXTENSION)), median: stroke.median};
		});
		cache.set(strokes, glyph);
	}
	return glyph;
}
