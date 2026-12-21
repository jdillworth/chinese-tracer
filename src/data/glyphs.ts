import {Skia, type SkPath} from '@shopify/react-native-skia';

import type {Point} from '../core/geometry';
import {smoothPenPath} from '../core/penPath';
import type {StrokeData} from './hanzi';

/** Uniform ink width in the 1024-point character box. */
export const PEN_WIDTH = 38;

export type GlyphStroke = {centerline: SkPath; median: Point[]};

const cache = new WeakMap<StrokeData[], GlyphStroke[]>();

function centerline(points: readonly Point[]) {
	const path = Skia.PathBuilder.Make();
	const geometry = smoothPenPath(points);
	if (geometry) {
		path.moveTo(...geometry.start);
		for (const {end, controls} of geometry.segments) {
			if (controls) {
				path.cubicTo(...controls[0], ...controls[1], ...end);
			} else {
				path.lineTo(...end);
			}
		}
	}
	return path.detach();
}

/** Skia paths for a character's strokes, built once per character. */
export function glyphStrokes(strokes: StrokeData[]) {
	let glyph = cache.get(strokes);
	if (!glyph) {
		glyph = strokes.map(({median}) => ({centerline: centerline(median), median}));
		cache.set(strokes, glyph);
	}
	return glyph;
}
