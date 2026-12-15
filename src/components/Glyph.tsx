import {Group, matchFont, Morphology, Paint, Path, Text} from '@shopify/react-native-skia';
import {useDerivedValue, type SharedValue} from 'react-native-reanimated';

import {strokeProgress, type CharacterTiming} from '../core/strokeAnimation';
import {BRUSH_WIDTH, type GlyphStroke} from '../data/glyphs';

const BOX = 1024;
const NUMBER_FONT = matchFont({fontSize: 80, fontWeight: 'bold'});

type GlyphProps = {
	strokes: GlyphStroke[];
	x: number;
	y: number;
	size: number;
	color: string;
	/** Loop time in ms; when given with `timing`, strokes draw in instead of showing in full. */
	time?: SharedValue<number>;
	timing?: CharacterTiming;
	/** Solid edges with no grey fringe, for small sizes in paper mode. */
	solid?: boolean;
	/** Shrinks strokes by this many points to offset glow through paper. */
	thinning?: number;
	numberColor?: string;
};

/** One character drawn from its stroke outlines into a `size`-point square at (x, y). */
export function Glyph({strokes, x, y, size, color, time, timing, solid = false, thinning = 0, numberColor}: GlyphProps) {
	const scale = size / BOX;
	const glyph = (
		<Group transform={[{translateX: x}, {translateY: y}, {scale}]}>
			{strokes.map((stroke, i) =>
				time && timing ? (
					<DrawInStroke key={i} stroke={stroke} index={i} time={time} timing={timing} color={color} />
				) : (
					<Path key={i} path={stroke.outline} color={color} antiAlias={!solid} />
				),
			)}
			{numberColor &&
				strokes.map((stroke, i) => (
					<Text
						key={i}
						x={stroke.median[0][0] - 60}
						y={stroke.median[0][1] - 20}
						text={String(i + 1)}
						font={NUMBER_FONT}
						color={numberColor}
					/>
				))}
		</Group>
	);
	if (thinning === 0) {
		return glyph;
	}
	return (
		<Group
			layer={
				<Paint>
					<Morphology operator="erode" radius={thinning} />
				</Paint>
			}
		>
			{glyph}
		</Group>
	);
}

type DrawInStrokeProps = {stroke: GlyphStroke; index: number; time: SharedValue<number>; timing: CharacterTiming; color: string};

/** A wide brush along the median, clipped to the outline, grows from the stroke's start (Hanzi Writer's technique). */
function DrawInStroke({stroke, index, time, timing, color}: DrawInStrokeProps) {
	const end = useDerivedValue(() => strokeProgress(time.get(), timing, index));
	return (
		<Group clip={stroke.outline}>
			<Path
				path={stroke.brush}
				style="stroke"
				strokeWidth={BRUSH_WIDTH}
				strokeCap="round"
				strokeJoin="round"
				color={color}
				start={0}
				end={end}
			/>
		</Group>
	);
}
