import * as Brightness from 'expo-brightness';
import {useKeepAwake} from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import {useEffect, useState} from 'react';
import {AppState, Pressable, StatusBar, StyleSheet, View} from 'react-native';
import {GestureDetector, useTapGesture} from 'react-native-gesture-handler';
import {scheduleOnRN} from 'react-native-worklets';

import {TriLabel} from './TriLabel';

const HINT_DURATION = 4000;
const UNLOCK_PRESS = 1000;

/** Full brightness while on screen and in the foreground; the user's brightness comes back otherwise. */
function useFullBrightness() {
	useEffect(() => {
		let original: number | undefined;
		const brighten = async () => {
			original ??= await Brightness.getBrightnessAsync();
			await Brightness.setBrightnessAsync(1);
		};
		const restore = async () => {
			if (original !== undefined) {
				await Brightness.setBrightnessAsync(original);
			}
		};
		brighten();
		const subscription = AppState.addEventListener('change', (state) => (state === 'active' ? brighten() : restore()));
		return () => {
			subscription.remove();
			restore();
		};
	}, []);
}

/** Paper and a pen moving across the screen shouldn't rotate it. */
function useCurrentOrientationLocked() {
	useEffect(() => {
		ScreenOrientation.getOrientationAsync().then((orientation) => {
			const lock =
				ScreenOrientation.OrientationLock[ScreenOrientation.Orientation[orientation] as keyof typeof ScreenOrientation.OrientationLock];
			if (lock !== undefined) {
				ScreenOrientation.lockAsync(lock);
			}
		});
		return () => {
			ScreenOrientation.unlockAsync();
		};
	}, []);
}

/**
 * Paper mode's device side and touch lock: full brightness, no idle sleep, fixed orientation, and every touch
 * swallowed except a long-press on the corner handle or a two-finger triple-tap, which call `onUnlock`.
 */
export function PaperModeLock({onUnlock}: {onUnlock: () => void}) {
	useKeepAwake('paperMode');
	useFullBrightness();
	useCurrentOrientationLocked();
	const [hintVisible, setHintVisible] = useState(true);
	useEffect(() => {
		const timer = setTimeout(() => setHintVisible(false), HINT_DURATION);
		return () => clearTimeout(timer);
	}, []);
	const tripleTap = useTapGesture({
		numberOfTaps: 3,
		minPointers: 2,
		onActivate: () => {
			'worklet';
			scheduleOnRN(onUnlock);
		},
	});
	return (
		<GestureDetector gesture={tripleTap}>
			<View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} testID="paper-lock">
				<StatusBar hidden />
				{hintVisible && (
					<View style={styles.hint} pointerEvents="none">
						<TriLabel label="unlockHint" size="medium" color="#9A9A9A" />
					</View>
				)}
				<Pressable
					style={styles.handle}
					onLongPress={onUnlock}
					delayLongPress={UNLOCK_PRESS}
					accessibilityRole="button"
					accessibilityLabel="Unlock"
					testID="paper-unlock"
				>
					<View style={styles.handleMark} />
				</Pressable>
			</View>
		</GestureDetector>
	);
}

const styles = StyleSheet.create({
	hint: {position: 'absolute', bottom: 48, left: 0, right: 0, alignItems: 'center'},
	handle: {position: 'absolute', top: 0, right: 0, width: 56, height: 56, alignItems: 'center', justifyContent: 'center'},
	handleMark: {width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: '#333333'},
});
