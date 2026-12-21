import {DarkTheme, DefaultTheme, Stack, ThemeProvider} from 'expo-router';
import {Suspense} from 'react';
import {ActivityIndicator, useColorScheme} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';

import {HanziDatabaseProvider} from '../data/hanziDatabase';

export default function RootLayout() {
	const scheme = useColorScheme();
	return (
		<GestureHandlerRootView style={{flex: 1}}>
			<ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
				<Suspense fallback={<ActivityIndicator style={{flex: 1}} />}>
					<HanziDatabaseProvider>
						{/* Keep route content below the native header on iPadOS, not behind its glass layer. */}
						<Stack screenOptions={{headerBackButtonDisplayMode: 'minimal', headerTransparent: false}} />
					</HanziDatabaseProvider>
				</Suspense>
			</ThemeProvider>
		</GestureHandlerRootView>
	);
}
