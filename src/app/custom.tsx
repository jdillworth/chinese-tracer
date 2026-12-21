import {router, Stack, useFocusEffect} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {useCallback, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import {headerTitle} from '../components/HeaderTitle';
import {TriLabel} from '../components/TriLabel';
import {parseText, practisableChars, segmentPinyin} from '../core/text';
import {hasStrokes, lookupPinyin, MAX_WORD_LENGTH} from '../data/hanzi';
import {deleteSavedText, getSavedTexts, saveText, type SavedText} from '../data/user';
import {useColors} from '../theme';

const LINE_HEIGHT = 30;
const MAX_LINES = 8;

export default function Custom() {
	const db = useSQLiteContext();
	const colors = useColors();
	const [text, setText] = useState('');
	const [hint, setHint] = useState<number | null>(null);
	const [saved, setSaved] = useState<SavedText[]>([]);
	useFocusEffect(useCallback(() => setSaved(getSavedTexts()), []));
	const normalised = text.replace(/\r\n?/g, '\n');
	const units = parseText(normalised, (char) => hasStrokes(db, char));
	const pinyin = segmentPinyin(normalised, (word) => lookupPinyin(db, word), MAX_WORD_LENGTH);
	const canPractise = practisableChars(units).length > 0;
	const practise = () => {
		saveText(normalised);
		router.push({pathname: '/practice', params: {source: 'custom', text: normalised}});
	};
	return (
		<ScrollView
			style={{backgroundColor: colors.background}}
			contentContainerStyle={styles.page}
			contentInsetAdjustmentBehavior="automatic"
			keyboardShouldPersistTaps="handled"
		>
			<Stack.Screen options={{headerTitle: headerTitle('custom')}} />
			<TextInput
				value={text}
				onChangeText={setText}
				multiline
				scrollEnabled
				style={[styles.input, {color: colors.text, backgroundColor: colors.surface, borderColor: colors.faint}]}
				placeholder="你好"
				placeholderTextColor={colors.muted}
				testID="custom-input"
			/>
			<View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
				{units.map((unit, i) =>
					unit.kind === 'lineBreak' ? (
						<View key={i} style={styles.lineBreak} />
					) : (
						<Pressable key={i} onPress={() => setHint(unit.kind === 'char' && !unit.practisable ? i : null)} style={styles.previewCell}>
							<Text style={{color: colors.muted, fontSize: 13}}>{unit.kind === 'char' ? (pinyin[i] ?? ' ') : ' '}</Text>
							<Text style={[styles.previewChar, {color: unit.kind === 'char' && unit.practisable ? colors.text : colors.faint}]}>
								{unit.char}
							</Text>
						</Pressable>
					),
				)}
			</View>
			{hint !== null && <TriLabel label="cantPractise" size="small" />}
			<Pressable
				onPress={practise}
				disabled={!canPractise}
				style={[styles.practise, {backgroundColor: colors.accent, opacity: canPractise ? 1 : 0.4}]}
				testID="custom-practise"
			>
				<TriLabel label="practise" size="medium" color="white" />
			</Pressable>
			{saved.length > 0 && (
				<View style={styles.saved}>
					<TriLabel label="recent" size="small" align="left" />
					{saved.map((item) => (
						<Swipeable
							key={item.id}
							renderRightActions={() => (
								<Pressable
									style={[styles.delete, {backgroundColor: colors.wrong}]}
									onPress={() => {
										deleteSavedText(item.id);
										setSaved(getSavedTexts());
									}}
								>
									<TriLabel label="delete" size="small" color="white" />
								</Pressable>
							)}
						>
							<Pressable style={[styles.savedRow, {backgroundColor: colors.surface}]} onPress={() => setText(item.text)}>
								<Text style={{color: colors.text, fontSize: 18}} numberOfLines={2}>
									{item.text}
								</Text>
							</Pressable>
						</Swipeable>
					))}
				</View>
			)}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	page: {padding: 24, gap: 16, maxWidth: 800, width: '100%', alignSelf: 'center'},
	input: {
		fontSize: 22,
		lineHeight: LINE_HEIGHT,
		minHeight: LINE_HEIGHT + 24,
		maxHeight: LINE_HEIGHT * MAX_LINES + 24,
		padding: 12,
		borderRadius: 12,
		borderWidth: 1,
		textAlignVertical: 'top',
	},
	preview: {flexDirection: 'row', flexWrap: 'wrap', gap: 4},
	previewCell: {alignItems: 'center', minWidth: 32},
	previewChar: {fontSize: 28},
	lineBreak: {width: '100%'},
	practise: {borderRadius: 14, padding: 14, alignItems: 'center'},
	saved: {gap: 8},
	savedRow: {padding: 14, borderRadius: 10},
	delete: {justifyContent: 'center', paddingHorizontal: 20, borderRadius: 10},
});
