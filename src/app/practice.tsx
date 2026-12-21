import {router, Stack, useLocalSearchParams} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {parseText, practisableChars} from '../core/text';
import {hasStrokes} from '../data/hanzi';
import {PaperModeLock} from '../components/PaperMode';
import {Segmented} from '../components/Segmented';
import {SettingsForm} from '../components/SettingsForm';
import {TracingView} from '../components/TracingView';
import {TriLabel} from '../components/TriLabel';
import {WritingView} from '../components/WritingView';
import {resolvePracticeItem, type PracticeParams} from '../practiceSource';
import {useSettings} from '../settings';
import {useColors} from '../theme';

type Mode = 'tracing' | 'writing';

export default function Practice() {
	const db = useSQLiteContext();
	const params = useLocalSearchParams<PracticeParams>();
	const settings = useSettings();
	const colors = useColors();
	const insets = useSafeAreaInsets();
	const [mode, setMode] = useState<Mode>('tracing');
	const [paperMode, setPaperMode] = useState(false);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const item = resolvePracticeItem(db, params, settings);
	const lines = item.text
		.split('\n')
		.map((line) => practisableChars(parseText(line, (char) => hasStrokes(db, char))))
		.filter((line) => line.length > 0);
	const go = (change: Partial<PracticeParams> | undefined) => change && router.setParams(change);
	return (
		<View
			style={[
				styles.container,
				{backgroundColor: colors.background},
				!paperMode && {paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: insets.bottom},
			]}
		>
			<Stack.Screen
				options={{
					headerShown: !paperMode,
					headerTitle: () => <TriLabel label={item.label} size="small" compact alwaysHanzi />,
					headerRight: () => (
						<Pressable onPress={() => setSettingsOpen(true)} hitSlop={12} accessibilityLabel="Settings" testID="practice-settings">
							<Text style={{fontSize: 24, color: colors.text}}>⚙︎</Text>
						</Pressable>
					),
				}}
			/>
			{!paperMode && (
				<View style={styles.bar}>
					<Segmented<Mode>
						options={[
							{value: 'tracing', label: 'tracing'},
							{value: 'writing', label: 'writing'},
						]}
						value={mode}
						onChange={setMode}
						testID="mode"
					/>
					{mode === 'tracing' && (
						<Pressable style={[styles.paperButton, {backgroundColor: '#000'}]} onPress={() => setPaperMode(true)} testID="paper-mode">
							<TriLabel label="paperMode" size="small" compact color="#FFF" />
						</Pressable>
					)}
				</View>
			)}
			{mode === 'tracing' ? (
				<TracingView lines={lines} paperMode={paperMode} />
			) : (
				<WritingView
					key={item.text}
					chars={lines.flat()}
					onPreviousItem={item.previous && (() => go(item.previous))}
					onNextItem={item.next && (() => go(item.next))}
				/>
			)}
			{mode === 'tracing' && !paperMode && (item.previous || item.next) && (
				<View style={styles.itemNav}>
					<Pressable
						disabled={!item.previous}
						onPress={() => go(item.previous)}
						style={{opacity: item.previous ? 1 : 0.3}}
						testID="item-previous"
					>
						<TriLabel label="previous" size="small" />
					</Pressable>
					<Pressable disabled={!item.next} onPress={() => go(item.next)} style={{opacity: item.next ? 1 : 0.3}} testID="item-next">
						<TriLabel label="next" size="small" />
					</Pressable>
				</View>
			)}
			{paperMode && <PaperModeLock onUnlock={() => setPaperMode(false)} />}
			<Modal visible={settingsOpen} presentationStyle="pageSheet" animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
				<ScrollView style={{backgroundColor: colors.background}} contentContainerStyle={styles.sheet}>
					<Pressable onPress={() => setSettingsOpen(false)} style={styles.close} accessibilityLabel="Close" testID="close-settings">
						<Text style={{fontSize: 22, color: colors.text}}>✕</Text>
					</Pressable>
					<SettingsForm sections={['script', mode]} />
				</ScrollView>
			</Modal>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {flex: 1},
	bar: {flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16, padding: 8},
	paperButton: {borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8},
	itemNav: {flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 16},
	sheet: {padding: 24},
	close: {alignSelf: 'flex-end', padding: 8},
});
