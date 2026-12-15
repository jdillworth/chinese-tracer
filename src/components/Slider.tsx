import {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import {scheduleOnRN} from 'react-native-worklets';

import {useColors} from '../theme';

type SliderProps = {value: number; onChange: (value: number) => void; accessibilityLabel: string};

const THUMB = 28;

/** A plain 0–1 slider with no readout. */
export function Slider({value, onChange, accessibilityLabel}: SliderProps) {
	const colors = useColors();
	const [width, setWidth] = useState(0);
	const track = Math.max(width - THUMB, 1);
	const pan = usePanGesture({
		minDistance: 0,
		onBegin: (event) => {
			'worklet';
			scheduleOnRN(onChange, Math.min(Math.max((event.x - THUMB / 2) / track, 0), 1));
		},
		onUpdate: (event) => {
			'worklet';
			scheduleOnRN(onChange, Math.min(Math.max((event.x - THUMB / 2) / track, 0), 1));
		},
	});
	return (
		<GestureDetector gesture={pan}>
			<View
				style={styles.container}
				onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
				accessible
				accessibilityRole="adjustable"
				accessibilityLabel={accessibilityLabel}
				accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
				onAccessibilityAction={(event) =>
					onChange(Math.min(Math.max(value + (event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1), 0), 1))
				}
			>
				<View style={[styles.track, {backgroundColor: colors.faint}]} />
				<View style={[styles.fill, {width: THUMB / 2 + value * track, backgroundColor: colors.accent}]} />
				<View style={[styles.thumb, {left: value * track, backgroundColor: colors.surface, borderColor: colors.accent}]} />
			</View>
		</GestureDetector>
	);
}

const styles = StyleSheet.create({
	container: {flex: 1, height: 44, justifyContent: 'center'},
	track: {position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: 4, borderRadius: 2},
	fill: {position: 'absolute', left: 0, height: 4, borderRadius: 2},
	thumb: {position: 'absolute', width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 2},
});
