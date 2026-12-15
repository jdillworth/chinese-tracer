import {Canvas, Path, Skia} from '@shopify/react-native-skia';

import {useColors} from '../theme';

/** A ring filled to `progress` (0–1), starting at the top. */
export function ProgressRing({progress, size = 44}: {progress: number; size?: number}) {
	const colors = useColors();
	const stroke = size / 9;
	const circle = Skia.PathBuilder.Make()
		.addCircle(size / 2, size / 2, (size - stroke) / 2)
		.build();
	const arc = Skia.PathBuilder.Make()
		.addArc({x: stroke / 2, y: stroke / 2, width: size - stroke, height: size - stroke}, -90, 360 * progress)
		.build();
	return (
		<Canvas style={{width: size, height: size}} accessibilityLabel={`${Math.round(progress * 100)}%`}>
			<Path path={circle} style="stroke" strokeWidth={stroke} color={colors.faint} />
			<Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="round" color={colors.accent} />
		</Canvas>
	);
}
