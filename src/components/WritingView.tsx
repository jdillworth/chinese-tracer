import {Canvas, Circle, Fill, Group, Path, Shadow, Skia, type SkPoint} from '@shopify/react-native-skia';
import {useSQLiteContext} from 'expo-sqlite';
import {useEffect, useReducer, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {GestureDetector, PointerType, usePanGesture} from 'react-native-gesture-handler';
import {Easing, useDerivedValue, useSharedValue, withRepeat, withSequence, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import {toCharacterBox, type Point} from '../core/geometry';
import {DEFAULT_MATCHER_CONFIG, matchStroke, type Difficulty, type MismatchReason} from '../core/matching/strokeMatcher';
import {INITIAL_SCORE, scoreReducer} from '../core/scoring';
import {BRUSH_WIDTH, glyphStrokes, type GlyphStroke} from '../data/glyphs';
import {getCharacter, getStrokes} from '../data/hanzi';
import {recordCompletion, saveSession} from '../data/user';
import type {LabelKey} from '../labels';
import {updateSettings, useSettings} from '../settings';
import {useColors} from '../theme';
import {GuideGrid} from './GuideGrid';
import {Glyph} from './Glyph';
import {Segmented} from './Segmented';
import {TriLabel} from './TriLabel';

const STYLUS = PointerType.STYLUS;
const INK_WIDTH = 10;
const PEEK_DURATION = 1000;
const CELEBRATION = 700;
const MESSAGE_DURATION = 1800;
const BOX = 1024;

const DIFFICULTIES: {value: Difficulty; label: LabelKey}[] = [
	{value: 1, label: 'beginner'},
	{value: 2, label: 'practice'},
	{value: 3, label: 'fluent'},
	{value: 4, label: 'fromMemory'},
];

type WritingViewProps = {chars: string[]; onNextItem?: () => void; onPreviousItem?: () => void};

/** One character at a time: draw each stroke in order, and the character repeats until Next. */
export function WritingView({chars, onNextItem, onPreviousItem}: WritingViewProps) {
	const db = useSQLiteContext();
	const colors = useColors();
	const {difficulty, stylusOnly, autoAdvance, guideGrid} = useSettings();
	const [position, setPosition] = useState(0);
	const [done, setDone] = useState<number[]>([]);
	const [peeked, setPeeked] = useState(false);
	const [peeking, setPeeking] = useState(false);
	const [message, setMessage] = useState<MismatchReason | null>(null);
	const [repeats, setRepeats] = useState(0);
	const [celebrating, setCelebrating] = useState(false);
	const [score, dispatch] = useReducer(scoreReducer, INITIAL_SCORE);
	const [size, setSize] = useState(0);
	const session = useRef({startedAt: 0, score: 0, completed: 0});
	useEffect(() => {
		session.current.score = score.score;
	}, [score]);

	const char = chars[Math.min(position, chars.length - 1)];
	const strokes = glyphStrokes(getStrokes(db, char));
	const info = getCharacter(db, char);
	const strokeIndex = done.length;

	useEffect(() => {
		const {current} = session;
		current.startedAt = Date.now();
		return () => {
			if (current.completed > 0) {
				saveSession(current.startedAt, current.score, current.completed);
			}
		};
	}, []);

	useEffect(() => {
		if (!message) {
			return;
		}
		const timer = setTimeout(() => setMessage(null), MESSAGE_DURATION);
		return () => clearTimeout(timer);
	}, [message]);

	const moveTo = (next: number) => {
		if (next < 0) {
			onPreviousItem?.();
			return;
		}
		if (next >= chars.length) {
			onNextItem?.();
			return;
		}
		setPosition(next);
		setDone([]);
		setPeeked(false);
		setRepeats(0);
		setMessage(null);
	};

	const screenPoints = useSharedValue<SkPoint[]>([]);
	const live = useDerivedValue(() => Skia.Path.Polygon(screenPoints.get(), false));
	const liveColor = useSharedValue(colors.ink);
	const liveOpacity = useSharedValue(1);
	const liveWidth = useSharedValue(INK_WIDTH);
	const points = useSharedValue<Point[]>([]);
	const stylusSeen = useSharedValue(false);
	const ignoring = useSharedValue(false);
	const celebration = useSharedValue(1);
	const celebrationTransform = useDerivedValue(() => [{scale: celebration.get()}]);

	const completeCharacter = () => {
		dispatch({type: 'completed', difficulty, peeked});
		if (!peeked) {
			recordCompletion(char, difficulty);
		}
		session.current.completed += 1;
		celebration.set(withSequence(withTiming(1.06, {duration: CELEBRATION / 2}), withTiming(1, {duration: CELEBRATION / 2})));
		setCelebrating(true);
		setTimeout(() => {
			setCelebrating(false);
			setDone([]);
			setPeeked(false);
			const completions = repeats + 1;
			setRepeats(completions);
			if (autoAdvance > 0 && completions >= autoAdvance) {
				moveTo(position + 1);
			}
		}, CELEBRATION);
	};

	const handleStroke = (userPoints: Point[]) => {
		if (celebrating || strokeIndex >= strokes.length) {
			return;
		}
		const medians = strokes.map((stroke) => stroke.median);
		const result = matchStroke(userPoints, medians, strokeIndex, difficulty);
		if (__DEV__) {
			// Real strokes for the matcher's test fixtures; see tools/fixtures/make_stroke_fixtures.py.
			console.log(
				'stroke',
				JSON.stringify({char, stroke: strokeIndex, result, points: userPoints.map(([x, y]) => [Math.round(x), Math.round(y)])}),
			);
		}
		if (result.matches) {
			liveOpacity.set(withTiming(0, {duration: 150}));
			const next = [...done, strokeIndex];
			setDone(next);
			if (next.length === strokes.length) {
				completeCharacter();
			}
			return;
		}
		liveColor.set(colors.wrong);
		liveOpacity.set(withTiming(0, {duration: 600}));
		if (DEFAULT_MATCHER_CONFIG.restartOnMistake) {
			setDone([]);
		}
		setMessage(result.reason);
		dispatch({type: 'mistake'});
	};

	const ink = colors.ink;
	const pan = usePanGesture({
		minDistance: 0,
		onBegin: (event) => {
			'worklet';
			if (event.pointerType === STYLUS) {
				stylusSeen.set(true);
			}
			// Palm rejection: once a stylus has been used, fingers on the canvas are ignored.
			ignoring.set(stylusOnly && stylusSeen.get() && event.pointerType !== STYLUS);
			if (ignoring.get()) {
				return;
			}
			screenPoints.set([{x: event.x, y: event.y}]);
			liveColor.set(ink);
			liveOpacity.set(1);
			const pressure = event.pointerType === STYLUS ? event.stylusData?.pressure : undefined;
			liveWidth.set(pressure ? INK_WIDTH * (0.5 + pressure) : INK_WIDTH);
			points.set([toCharacterBox([event.x, event.y], [0, 0], size)]);
		},
		onUpdate: (event) => {
			'worklet';
			if (ignoring.get()) {
				return;
			}
			screenPoints.modify((current) => {
				current.push({x: event.x, y: event.y});
				return current;
			});
			points.modify((current) => {
				current.push(toCharacterBox([event.x, event.y], [0, 0], size));
				return current;
			});
		},
		onFinalize: () => {
			'worklet';
			if (!ignoring.get()) {
				scheduleOnRN(handleStroke, points.get());
			}
		},
	});

	const peek = () => {
		setPeeked(true);
		setPeeking(true);
		setTimeout(() => setPeeking(false), PEEK_DURATION);
	};

	const showRecess = difficulty <= 2;
	const exampleSize = difficulty === 3 ? 72 : 120;
	return (
		<View style={styles.container}>
			<View style={styles.strip}>
				{chars.map((stripChar, i) => (
					<Pressable key={i} onPress={() => moveTo(i)} accessibilityLabel={stripChar} accessibilityLanguage="zh-Hans">
						<Text style={[styles.stripChar, {color: i === position ? colors.accent : colors.muted}, i === position && styles.stripCurrent]}>
							{stripChar}
						</Text>
					</Pressable>
				))}
			</View>
			<View style={styles.toolbar}>
				<Segmented
					options={DIFFICULTIES}
					value={difficulty}
					onChange={(value) => updateSettings({difficulty: value})}
					testID="difficulty"
				/>
				<ScoreCounter score={score.score} />
			</View>
			<View style={styles.main}>
				<View style={styles.side}>
					{difficulty <= 3 ? (
						<Canvas style={{width: exampleSize, height: exampleSize}}>
							<Glyph strokes={strokes} x={0} y={0} size={exampleSize} color={colors.text} />
						</Canvas>
					) : (
						<View style={styles.prompt}>
							<Text style={[styles.promptPinyin, {color: colors.text}]}>{info?.pinyin}</Text>
							<Text style={{color: colors.muted}} numberOfLines={3}>
								{info?.definition?.split(';')[0]}
							</Text>
							<Pressable onPress={peek} style={[styles.button, {backgroundColor: colors.surface}]} testID="peek">
								<TriLabel label="peek" size="small" compact />
							</Pressable>
						</View>
					)}
				</View>
				<View
					style={styles.canvasArea}
					onLayout={(event) => setSize(Math.min(event.nativeEvent.layout.width, event.nativeEvent.layout.height))}
				>
					{size > 0 && (
						<GestureDetector gesture={pan}>
							<Canvas style={{width: size, height: size}} testID="writing-canvas">
								<Fill color={colors.paper} />
								<Group origin={{x: size / 2, y: size / 2}} transform={celebrationTransform}>
									{guideGrid && <GuideGrid x={0} y={0} size={size} color={colors.faint} />}
									<Group transform={[{scale: size / BOX}]}>
										{showRecess &&
											strokes.map((stroke, i) => (
												<Path key={i} path={stroke.outline} color={colors.recess}>
													<Shadow dx={6} dy={6} blur={8} color="rgba(0,0,0,0.35)" inner />
												</Path>
											))}
										{difficulty === 1 && strokeIndex < strokes.length && (
											<NextStrokeHint stroke={strokes[strokeIndex]} color={colors.accent} />
										)}
										{done.map((i) => (
											<InkStroke key={`${position}-${repeats}-${i}`} stroke={strokes[i]} color={colors.ink} />
										))}
									</Group>
									{peeking && <Glyph strokes={strokes} x={0} y={0} size={size} color={colors.muted} />}
								</Group>
								<Path
									path={live}
									style="stroke"
									strokeWidth={liveWidth}
									strokeCap="round"
									strokeJoin="round"
									color={liveColor}
									opacity={liveOpacity}
								/>
							</Canvas>
						</GestureDetector>
					)}
					{message && (
						<View style={[styles.message, {backgroundColor: colors.wrong}]} pointerEvents="none">
							<TriLabel label={message} size="small" compact color="white" />
						</View>
					)}
				</View>
			</View>
			<View style={styles.controls}>
				<ControlButton
					label="previous"
					onPress={() => moveTo(position - 1)}
					disabled={position === 0 && !onPreviousItem}
					testID="previous"
				/>
				<ControlButton label="startOver" onPress={() => setDone([])} testID="start-over" />
				<ControlButton
					label="next"
					onPress={() => moveTo(position + 1)}
					disabled={position === chars.length - 1 && !onNextItem}
					testID="next"
				/>
			</View>
		</View>
	);
}

/** The reference stroke inks in quickly along its median once the user's stroke matches. */
function InkStroke({stroke, color}: {stroke: GlyphStroke; color: string}) {
	const end = useSharedValue(0);
	useEffect(() => {
		end.set(withTiming(1, {duration: 160, easing: Easing.out(Easing.cubic)}));
	}, [end]);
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

/** Beginner hints: the next stroke pulses and a dot marks where it starts. */
function NextStrokeHint({stroke, color}: {stroke: GlyphStroke; color: string}) {
	const opacity = useSharedValue(0.15);
	useEffect(() => {
		opacity.set(withRepeat(withTiming(0.45, {duration: 700}), -1, true));
	}, [opacity]);
	const [x, y] = stroke.median[0];
	return (
		<Group>
			<Path path={stroke.outline} color={color} opacity={opacity} />
			<Circle cx={x} cy={y} r={28} color={color} />
		</Group>
	);
}

function ScoreCounter({score}: {score: number}) {
	const colors = useColors();
	const [shown, setShown] = useState(score);
	useEffect(() => {
		if (shown === score) {
			return;
		}
		const timer = setTimeout(
			() => setShown((value) => value + Math.sign(score - value) * Math.max(1, Math.ceil(Math.abs(score - value) / 8))),
			30,
		);
		return () => clearTimeout(timer);
	}, [shown, score]);
	return (
		<View style={styles.score}>
			<TriLabel label="score" size="small" />
			<Text style={[styles.scoreValue, {color: colors.text}]} testID="score">
				{shown}
			</Text>
		</View>
	);
}

function ControlButton({
	label,
	onPress,
	disabled = false,
	testID,
}: {
	label: LabelKey;
	onPress: () => void;
	disabled?: boolean;
	testID: string;
}) {
	const colors = useColors();
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled}
			style={[styles.button, {backgroundColor: colors.surface, opacity: disabled ? 0.4 : 1}]}
			testID={testID}
		>
			<TriLabel label={label} size="small" />
		</Pressable>
	);
}

const styles = StyleSheet.create({
	container: {flex: 1, padding: 12, gap: 12},
	strip: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6},
	stripChar: {fontSize: 26},
	stripCurrent: {textDecorationLine: 'underline'},
	toolbar: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12},
	main: {flex: 1, flexDirection: 'row', gap: 12},
	side: {width: 140, alignItems: 'center', paddingTop: 12},
	prompt: {alignItems: 'center', gap: 8},
	promptPinyin: {fontSize: 28, fontWeight: '600'},
	canvasArea: {flex: 1, alignItems: 'center', justifyContent: 'center'},
	message: {position: 'absolute', bottom: 12, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8},
	controls: {flexDirection: 'row', justifyContent: 'center', gap: 16},
	button: {borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center'},
	score: {flexDirection: 'row', alignItems: 'center', gap: 8},
	scoreValue: {fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 64, textAlign: 'right'},
});
