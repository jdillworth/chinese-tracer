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
						<Stack screenOptions={{headerBackButtonDisplayMode: 'minimal'}}>
							{/* Fixed toolbars cannot use a root scroll view’s automatic header inset. */}
							<Stack.Screen name="hsk/[level]" options={{headerTransparent: false}} />
							<Stack.Screen name="notes" options={{headerTransparent: false}} />
							<Stack.Screen name="practice" options={{headerTransparent: false}} />
						</Stack>
					</HanziDatabaseProvider>
				</Suspense>
			</ThemeProvider>
		</GestureHandlerRootView>
	);
}
