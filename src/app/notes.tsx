import {router, Stack} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';

import {headerTitle} from '../components/HeaderTitle';
import {Segmented} from '../components/Segmented';
import {TriLabel} from '../components/TriLabel';
import {getContentItems} from '../data/hanzi';
import {useColors} from '../theme';

const TABS = {
	family: '#FFE8A3',
	couple: '#FFD1DC',
	kids: '#C8EBC4',
} as const;
type Tab = keyof typeof TABS;

export default function Notes() {
	const db = useSQLiteContext();
	const colors = useColors();
	const [tab, setTab] = useState<Tab>('family');
	return (
		<View style={{flex: 1, backgroundColor: colors.background}}>
			<Stack.Screen options={{headerTitle: headerTitle('notes')}} />
			<View style={styles.tabs}>
				<Segmented<Tab>
					options={(Object.keys(TABS) as Tab[]).map((value) => ({value, label: value}))}
					value={tab}
					onChange={setTab}
					testID="notes-tab"
				/>
			</View>
			<ScrollView contentContainerStyle={styles.list}>
				{getContentItems(db, 'note', tab).map((item) => (
					<Pressable
						key={item.id}
						style={[styles.note, {backgroundColor: TABS[tab]}]}
						onPress={() => router.push({pathname: '/practice', params: {source: 'content', id: item.id}})}
						testID={`note-${item.id}`}
					>
						<TriLabel label={{...item, en: item.english}} size="medium" align="left" color="#1D1B18" alwaysHanzi />
					</Pressable>
				))}
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	tabs: {padding: 12},
	list: {padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center'},
	note: {
		borderRadius: 4,
		padding: 16,
		shadowColor: '#000',
		shadowOpacity: 0.12,
		shadowRadius: 4,
		shadowOffset: {width: 0, height: 2},
	},
});
