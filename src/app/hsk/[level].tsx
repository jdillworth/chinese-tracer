import {FlashList} from '@shopify/flash-list';
import {router, Stack, useFocusEffect, useLocalSearchParams} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {useCallback, useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, useWindowDimensions, View} from 'react-native';

import {Segmented} from '../../components/Segmented';
import {getHskCharacters, getHskLevels, hskLevelName} from '../../data/hanzi';
import {getBestLevels} from '../../data/user';
import {updateSettings, useSettings, type Settings} from '../../settings';
import {useColors} from '../../theme';

export default function HskGrid() {
	const db = useSQLiteContext();
	const level = Number(useLocalSearchParams<{level: string}>().level);
	const {hskVersion, script, hskSort} = useSettings();
	const colors = useColors();
	const {width} = useWindowDimensions();
	const chars = getHskCharacters(db, hskVersion, level, script, hskSort);
	const levelInfo = getHskLevels(db, hskVersion).find((row) => row.level === level);
	const [bestLevels, setBestLevels] = useState(new Map<string, number>());
	useFocusEffect(
		useCallback(() => {
			setBestLevels(getBestLevels(chars.map((row) => row.char)));
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [hskVersion, script, level]),
	);
	const cellSize = width >= 600 ? 120 : 84;
	const columns = Math.max(3, Math.floor((width - 16) / cellSize));
	const title = `HSK ${levelInfo ? hskLevelName(levelInfo) : level}`;
	return (
		<View style={{flex: 1, backgroundColor: colors.background}}>
			<Stack.Screen options={{title}} />
			<View style={styles.toolbar}>
				<Segmented<Settings['hskSort']>
					options={[
						{value: 'syllabus', label: 'syllabusOrder'},
						{value: 'strokes', label: 'strokeCount'},
					]}
					value={hskSort}
					onChange={(sort) => updateSettings({hskSort: sort})}
				/>
			</View>
			<FlashList
				data={chars}
				numColumns={columns}
				key={`${columns}-${hskSort}-${script}`}
				contentContainerStyle={{padding: 8}}
				keyExtractor={(row) => row.char}
				renderItem={({item, index}) => {
					const best = bestLevels.get(item.char);
					return (
						<Pressable
							style={[styles.cell, {height: cellSize, backgroundColor: colors.surface}]}
							onPress={() => router.push({pathname: '/practice', params: {source: 'hsk', level, index}})}
							onLongPress={() => Alert.alert(item.char, [item.pinyin, item.definition].filter(Boolean).join('\n'))}
							accessibilityLabel={item.char}
							accessibilityLanguage={script === 'traditional' ? 'zh-Hant' : 'zh-Hans'}
							testID={`hsk-char-${index}`}
						>
							<Text style={[styles.char, {fontSize: cellSize * 0.4, color: colors.text}]}>{item.char}</Text>
							<Text style={{color: colors.muted}} maxFontSizeMultiplier={1.5}>
								{item.pinyin}
							</Text>
							{best !== undefined && <Text style={[styles.medal, {color: colors.accent}]}>{'★'.repeat(best)}</Text>}
						</Pressable>
					);
				}}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	toolbar: {padding: 12},
	cell: {flex: 1, margin: 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center'},
	char: {fontWeight: '400'},
	medal: {position: 'absolute', top: 4, right: 6, fontSize: 10},
});
