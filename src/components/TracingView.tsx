import {Canvas, Fill} from '@shopify/react-native-skia';
import {useSQLiteContext} from 'expo-sqlite';
import {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useFrameCallback, useReducedMotion, useSharedValue} from 'react-native-reanimated';

import {sequenceTimings, type Playback} from '../core/strokeAnimation';
import {cellGap, clampCellSize, isSmallForPaper, layoutPages, MIN_CELL_SIZE, type Page} from '../core/tracingLayout';
import {glyphStrokes, PEN_WIDTH} from '../data/glyphs';
import {getStrokes} from '../data/hanzi';
import {LABELS} from '../labels';
import {updateSettings, useSettings} from '../settings';
import {PAPER, useColors} from '../theme';
import {Glyph} from './Glyph';
import {GuideGrid} from './GuideGrid';
import {Slider} from './Slider';

const SCALE_STEP = 1.25;
const PAGE_PADDING = 16;

type TracingViewProps = {lines: string[][]; paperMode: boolean};

type Look = {background: string; strokes: string; grid: string | null; numbers: string | null; solid: boolean; strokeWidth: number};

/** Characters drawn from stroke data at a user-chosen size, paging when they don't fit. */
export function TracingView({lines, paperMode}: TracingViewProps) {
	const settings = useSettings();
	const colors = useColors();
	const reduceMotion = useReducedMotion();
	const [area, setArea] = useState({width: 0, height: 0});
	const page = {width: area.width - 2 * PAGE_PADDING, height: area.height - 2 * PAGE_PADDING};
	const maxCellSize = Math.min(page.width, page.height);
	const cellSize = clampCellSize(settings.cellSize, maxCellSize);
	const paperSmall = paperMode && isSmallForPaper(cellSize);
	const gap = cellGap(cellSize, paperSmall);
	const playback: Playback = settings.playback ?? (reduceMotion ? 'static' : 'together');
	const {pages} = layoutPages(
		lines.map((line) => line.length),
		page,
		cellSize,
		gap,
	);
	const paperStrokes = settings.invert ? PAPER.background : PAPER.strokes;
	const look: Look = paperMode
		? {
				background: settings.invert ? PAPER.strokes : PAPER.background,
				strokes: paperStrokes,
				grid: settings.guideGrid && !paperSmall ? (settings.invert ? '#D0D0D0' : PAPER.grid) : null,
				numbers: settings.strokeNumbers && playback === 'static' && !paperSmall ? '#E0483E' : null,
				solid: paperSmall,
				strokeWidth: paperSmall ? Math.max(20, PEN_WIDTH - settings.strokeWeight * 5) : PEN_WIDTH,
			}
		: {
				background: colors.paper,
				strokes: colors.ink,
				grid: settings.guideGrid ? colors.faint : null,
				numbers: settings.strokeNumbers && playback === 'static' ? colors.accent : null,
				solid: false,
				strokeWidth: PEN_WIDTH,
			};
	const setCellSize = (size: number) => updateSettings({cellSize: clampCellSize(size, maxCellSize)});
	const sliderRange = Math.max(maxCellSize - MIN_CELL_SIZE, 1);
	return (
		<View style={[styles.container, {backgroundColor: look.background}]}>
			{!paperMode && (
				<View style={styles.scale}>
					<ScaleButton text="−" label="Smaller" onPress={() => setCellSize(cellSize / SCALE_STEP)} testID="scale-down" />
					<Slider
						value={(cellSize - MIN_CELL_SIZE) / sliderRange}
						onChange={(value) => setCellSize(MIN_CELL_SIZE + value * sliderRange)}
						accessibilityLabel={LABELS.size.en}
					/>
					<ScaleButton text="+" label="Bigger" onPress={() => setCellSize(cellSize * SCALE_STEP)} testID="scale-up" />
				</View>
			)}
			<View style={styles.pages} onLayout={(event) => setArea(event.nativeEvent.layout)}>
				{area.width > 0 && (
					<ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
						{pages.map((rows, i) => (
							<TracingPage key={i} rows={rows} lines={lines} area={area} cellSize={cellSize} gap={gap} playback={playback} look={look} />
						))}
					</ScrollView>
				)}
			</View>
		</View>
	);
}

function ScaleButton({text, label, onPress, testID}: {text: string; label: string; onPress: () => void; testID: string}) {
	const colors = useColors();
	return (
		<Pressable onPress={onPress} style={[styles.scaleButton, {backgroundColor: colors.surface}]} accessibilityLabel={label} testID={testID}>
			<Text style={[styles.scaleText, {color: colors.text}]}>{text}</Text>
		</Pressable>
	);
}

type TracingPageProps = {
	rows: Page;
	lines: string[][];
	area: {width: number; height: number};
	cellSize: number;
	gap: number;
	playback: Playback;
	look: Look;
};

function TracingPage({rows, lines, area, cellSize, gap, playback, look}: TracingPageProps) {
	const db = useSQLiteContext();
	const cells = rows.flatMap((row, r) =>
		row.map((position, c) => ({
			row: r,
			column: c,
			strokes: glyphStrokes(getStrokes(db, lines[position.line][position.index])),
		})),
	);
	const step = cellSize + gap;
	const columns = Math.max(...rows.map((row) => row.length));
	const left = (area.width - (columns * step - gap)) / 2;
	const top = (area.height - (rows.length * step - gap)) / 2;
	const animated = playback !== 'static';
	const {timings, loopDuration} = sequenceTimings(
		cells.map((cell) => cell.strokes.map((stroke) => stroke.median)),
		animated ? playback : 'together',
	);
	const time = useSharedValue(0);
	const frameCallback = useFrameCallback((frame) => {
		time.set((time.get() + (frame.timeSincePreviousFrame ?? 0)) % loopDuration);
	}, animated);
	useEffect(() => frameCallback.setActive(animated), [frameCallback, animated]);
	return (
		<Canvas
			style={{width: area.width, height: area.height}}
			accessibilityLabel={cells.length > 0 ? lines.map((line) => line.join('')).join(' ') : ''}
		>
			<Fill color={look.background} />
			{look.grid &&
				cells.map((cell, i) => (
					<GuideGrid key={`grid-${i}`} x={left + cell.column * step} y={top + cell.row * step} size={cellSize} color={look.grid!} />
				))}
			{cells.map((cell, i) => (
				<Glyph
					key={i}
					strokes={cell.strokes}
					x={left + cell.column * step}
					y={top + cell.row * step}
					size={cellSize}
					color={look.strokes}
					time={animated ? time : undefined}
					timing={timings[i]}
					solid={look.solid}
					strokeWidth={look.strokeWidth}
					numberColor={look.numbers ?? undefined}
				/>
			))}
		</Canvas>
	);
}

const styles = StyleSheet.create({
	container: {flex: 1},
	scale: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8},
	scaleButton: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center'},
	scaleText: {fontSize: 26, fontWeight: '500'},
	pages: {flex: 1},
});
