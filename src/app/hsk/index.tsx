import {Link, Stack, useFocusEffect} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {useCallback, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {headerTitle} from '../../components/HeaderTitle';
import {ProgressRing} from '../../components/ProgressRing';
import {TriLabel} from '../../components/TriLabel';
import {getHskCharacters, getHskLevels, hskLevelName} from '../../data/hanzi';
import {getBestLevels} from '../../data/user';
import type {LabelKey} from '../../labels';
import {useSettings} from '../../settings';
import {useColors} from '../../theme';

const STAGES: {label: LabelKey; first: number; last: number}[] = [
	{label: 'elementary', first: 1, last: 3},
	{label: 'intermediate', first: 4, last: 6},
	{label: 'advanced', first: 7, last: 9},
];

export default function LevelPicker() {
	const db = useSQLiteContext();
	const {hskVersion, script} = useSettings();
	const colors = useColors();
	const levels = getHskLevels(db, hskVersion).map((level) => ({
		...level,
		chars: getHskCharacters(db, hskVersion, level.level, script, 'syllabus').map((row) => row.char),
	}));
	const [practised, setPractised] = useState(new Map<string, number>());
	useFocusEffect(
		useCallback(() => {
			setPractised(getBestLevels(levels.flatMap((level) => level.chars)));
			// Reload when the script or version changes, not on every render.
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [hskVersion, script]),
	);
	return (
		<ScrollView contentInsetAdjustmentBehavior="automatic" style={{backgroundColor: colors.background}} contentContainerStyle={styles.page}>
			<Stack.Screen options={{headerTitle: headerTitle('hsk')}} />
			<Text style={[styles.version, {color: colors.muted}]}>HSK {hskVersion}</Text>
			{script === 'traditional' && <TriLabel label="hskTradNote" size="small" />}
			{STAGES.map((stage) => {
				const stageLevels = levels.filter((level) => level.level >= stage.first && level.level <= stage.last);
				return (
					stageLevels.length > 0 && (
						<View key={stage.label} style={styles.stage}>
							<TriLabel label={stage.label} size="medium" align="left" />
							<View style={styles.tiles}>
								{stageLevels.map((level) => (
									<Link key={level.level} href={{pathname: '/hsk/[level]', params: {level: level.level}}} asChild>
										<Pressable style={StyleSheet.flatten([styles.tile, {backgroundColor: colors.surface}])} testID={`hsk-level-${level.level}`}>
											<Text style={[styles.levelNumber, {color: colors.text}]}>{hskLevelName(level)}</Text>
											<ProgressRing progress={level.chars.filter((char) => practised.has(char)).length / level.chars.length} />
											<Text style={{color: colors.muted}}>{level.chars.length} 字</Text>
										</Pressable>
									</Link>
								))}
							</View>
						</View>
					)
				);
			})}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	page: {padding: 24, gap: 24},
	version: {fontSize: 13, textAlign: 'center'},
	stage: {gap: 12},
	tiles: {flexDirection: 'row', flexWrap: 'wrap', gap: 16},
	tile: {width: 140, borderRadius: 20, padding: 16, alignItems: 'center', gap: 8},
	levelNumber: {fontSize: 32, fontWeight: '700'},
});
