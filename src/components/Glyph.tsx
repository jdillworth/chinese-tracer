import {Group, matchFont, Path, Text} from '@shopify/react-native-skia';
import {useDerivedValue, type SharedValue} from 'react-native-reanimated';

import {strokeProgress, type CharacterTiming} from '../core/strokeAnimation';
import {PEN_WIDTH, type GlyphStroke} from '../data/glyphs';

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
	/** Uniform line width in original character coordinates. */
	strokeWidth?: number;
	numberColor?: string;
};

/** One character drawn from its stroke centerlines into a `size`-point square at (x, y). */
export function Glyph({strokes, x, y, size, color, time, timing, solid = false, strokeWidth = PEN_WIDTH, numberColor}: GlyphProps) {
	const scale = size / BOX;
	return (
		<Group transform={[{translateX: x}, {translateY: y}, {scale}]}>
			{strokes.map((stroke, i) =>
				time && timing ? (
					<DrawInStroke key={i} stroke={stroke} index={i} time={time} timing={timing} color={color} strokeWidth={strokeWidth} solid={solid} />
				) : (
					<Path key={i} path={stroke.centerline} color={color} style="stroke" strokeWidth={strokeWidth} strokeCap="round" strokeJoin="round" antiAlias={!solid} />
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
}

type DrawInStrokeProps = {stroke: GlyphStroke; index: number; time: SharedValue<number>; timing: CharacterTiming; color: string; strokeWidth: number; solid: boolean};

/** Reveal the pen line from the start of the stroke. */
function DrawInStroke({stroke, index, time, timing, color, strokeWidth, solid}: DrawInStrokeProps) {
	const end = useDerivedValue(() => strokeProgress(time.get(), timing, index));
	return (
		<Path
			path={stroke.centerline}
			style="stroke"
			strokeWidth={strokeWidth}
			antiAlias={!solid}
			strokeCap="round"
			strokeJoin="round"
			color={color}
			start={0}
			end={end}
		/>
	);
}
