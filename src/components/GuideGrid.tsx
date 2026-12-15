import {DashPathEffect, Group, Line, Rect} from '@shopify/react-native-skia';

type GuideGridProps = {x: number; y: number; size: number; color: string};

/** 米字格 (mǐzìgé): a square with dashed centre lines and diagonals. */
export function GuideGrid({x, y, size, color}: GuideGridProps) {
	const dash = Math.max(3, size / 30);
	return (
		<Group color={color} style="stroke" strokeWidth={1}>
			<Rect x={x} y={y} width={size} height={size} />
			<Group>
				<DashPathEffect intervals={[dash, dash]} />
				<Line p1={{x: x + size / 2, y}} p2={{x: x + size / 2, y: y + size}} />
				<Line p1={{x, y: y + size / 2}} p2={{x: x + size, y: y + size / 2}} />
				<Line p1={{x, y}} p2={{x: x + size, y: y + size}} />
				<Line p1={{x: x + size, y}} p2={{x, y: y + size}} />
			</Group>
		</Group>
	);
}
