import {Canvas} from '@shopify/react-native-skia';
import {Image} from 'expo-image';
import {useSQLiteContext} from 'expo-sqlite';
import {View} from 'react-native';

import type {Art} from '../art';
import {glyphStrokes} from '../data/glyphs';
import {getStrokes} from '../data/hanzi';
import {Glyph} from './Glyph';

type ArtWithTextProps = {art: Art; text?: string; size: number};

/** Art with hanzi drawn from stroke data into its text box, so it follows the Simplified/Traditional switch. */
export function ArtWithText({art, text = '', size}: ArtWithTextProps) {
	const db = useSQLiteContext();
	const {box} = art;
	const chars = Array.from(text)
		.map((char) => getStrokes(db, char))
		.filter((strokes) => strokes.length > 0);
	const width = box.width * size;
	const height = box.height * size;
	const cell = chars.length > 0 ? Math.min(height, width / chars.length) : 0;
	const startX = (width - cell * chars.length) / 2;
	return (
		<View style={{width: size, height: size}} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
			<Image source={art.image} style={{width: size, height: size}} contentFit="contain" />
			{cell > 0 && (
				<Canvas
					style={{
						position: 'absolute',
						left: box.x * size,
						top: box.y * size,
						width,
						height,
						transform: [{rotate: `${box.rotation}deg`}],
					}}
				>
					{chars.map((strokes, i) => (
						<Glyph
							key={i}
							strokes={glyphStrokes(strokes)}
							x={startX + i * cell}
							y={(height - cell) / 2}
							size={cell}
							color={box.textColor}
						/>
					))}
				</Canvas>
			)}
		</View>
	);
}
