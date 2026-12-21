import {router, Stack} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {Pressable, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';

import {artNamed} from '../art';
import {ArtWithText} from '../components/ArtWithText';
import {headerTitle} from '../components/HeaderTitle';
import {hanziFor, TriLabel} from '../components/TriLabel';
import {getContentItems} from '../data/hanzi';
import {useSettings} from '../settings';
import {useColors} from '../theme';

export default function Signs() {
	const db = useSQLiteContext();
	const {script} = useSettings();
	const colors = useColors();
	const {width} = useWindowDimensions();
	const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
	const cardWidth = (width - 16 * (columns + 1)) / columns;
	return (
		<ScrollView contentInsetAdjustmentBehavior="automatic" style={{backgroundColor: colors.background}} contentContainerStyle={styles.grid}>
			<Stack.Screen options={{headerTitle: headerTitle('signs')}} />
			{getContentItems(db, 'sign').map((item) => (
				<Pressable
					key={item.id}
					style={[styles.card, {width: cardWidth, backgroundColor: colors.surface}]}
					onPress={() => router.push({pathname: '/practice', params: {source: 'content', id: item.id}})}
					testID={`sign-${item.id}`}
				>
					{item.artAsset && <ArtWithText art={artNamed(item.artAsset)} text={hanziFor(item, script)} size={cardWidth - 24} />}
					<TriLabel label={{...item, en: item.english}} size="small" />
				</Pressable>
			))}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 16, padding: 16},
	card: {borderRadius: 16, padding: 12, alignItems: 'center', gap: 4},
});
