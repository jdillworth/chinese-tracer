import {Stack} from 'expo-router';
import {Linking, ScrollView, StyleSheet, Text, View} from 'react-native';

import ACKNOWLEDGEMENTS from '../Acknowledgements.json';
import {headerTitle} from '../components/HeaderTitle';
import {useColors} from '../theme';

/** Every license notice the bundled data and ported code require. */
export default function Acknowledgements() {
	const colors = useColors();
	return (
		<ScrollView contentInsetAdjustmentBehavior="automatic" style={{backgroundColor: colors.background}} contentContainerStyle={styles.page}>
			<Stack.Screen options={{headerTitle: headerTitle('acknowledgements')}} />
			{ACKNOWLEDGEMENTS.map((item) => (
				<View key={item.name} style={styles.item}>
					<Text style={[styles.name, {color: colors.text}]}>{item.name}</Text>
					<Text style={{color: colors.text}}>{item.use}</Text>
					<Text style={{color: colors.accent}} onPress={() => Linking.openURL(item.url)} accessibilityRole="link">
						{item.license} · {item.url}
					</Text>
					<Text style={[styles.text, {color: colors.muted}]} selectable>
						{item.text}
					</Text>
				</View>
			))}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	page: {padding: 24, gap: 32, maxWidth: 800, width: '100%', alignSelf: 'center'},
	item: {gap: 6},
	name: {fontSize: 18, fontWeight: '600'},
	text: {fontSize: 12, fontFamily: 'Menlo'},
});
