import {Stack} from 'expo-router';
import {ScrollView, StyleSheet} from 'react-native';

import {headerTitle} from '../components/HeaderTitle';
import {SettingsForm} from '../components/SettingsForm';
import {useColors} from '../theme';

export default function Settings() {
	const colors = useColors();
	return (
		<ScrollView contentInsetAdjustmentBehavior="automatic" style={{backgroundColor: colors.background}} contentContainerStyle={styles.page}>
			<Stack.Screen options={{headerTitle: headerTitle('settings')}} />
			<SettingsForm sections={['script', 'general', 'tracing', 'writing']} />
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	page: {padding: 24, maxWidth: 800, width: '100%', alignSelf: 'center'},
});
