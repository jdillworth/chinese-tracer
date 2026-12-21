import {Skia, type SkPath} from '@shopify/react-native-skia';

import type {Point} from '../core/geometry';
import type {StrokeData} from './hanzi';

/** Uniform ink width in the 1024-point character box. */
export const PEN_WIDTH = 38;

export type GlyphStroke = {centerline: SkPath; median: Point[]};

const cache = new WeakMap<StrokeData[], GlyphStroke[]>();

function polyline(points: readonly Point[]) {
	const vertices = points.map(([x, y]) => ({x, y}));
	if (vertices.length === 1) {
		// Give single-point dots a nonzero path length so Skia can trim and display them.
		vertices.push({x: vertices[0].x + 0.01, y: vertices[0].y});
	}
	return Skia.Path.Polygon(vertices, false);
}

/** Skia paths for a character's strokes, built once per character. */
export function glyphStrokes(strokes: StrokeData[]) {
	let glyph = cache.get(strokes);
	if (!glyph) {
		glyph = strokes.map(({median}) => ({centerline: polyline(median), median}));
		cache.set(strokes, glyph);
	}
	return glyph;
}
