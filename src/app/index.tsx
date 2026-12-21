import {Link, Stack, type Href} from 'expo-router';
import type {ReactNode} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';

import {ART} from '../art';
import {ArtWithText} from '../components/ArtWithText';
import {headerTitle} from '../components/HeaderTitle';
import {hanziFor, TriLabel} from '../components/TriLabel';
import type {LabelKey} from '../labels';
import {useSettings} from '../settings';
import {useColors} from '../theme';

const COMPACT_WIDTH = 600;

export default function Home() {
	const {width} = useWindowDimensions();
	const {script} = useSettings();
	const colors = useColors();
	const columns = width < COMPACT_WIDTH ? 1 : 2;
	const tileWidth = (width - 24 * (columns + 1)) / columns;
	const artSize = Math.min(tileWidth * 0.6, 260);
	return (
		<ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.grid} style={{backgroundColor: colors.background}}>
			<Stack.Screen
				options={{
					headerTitle: headerTitle('appName'),
					headerRight: () => (
						<Link href="/settings" asChild>
							<Pressable hitSlop={12} accessibilityLabel="Settings" testID="open-settings">
								<Text style={{fontSize: 24, color: colors.text}}>⚙︎</Text>
							</Pressable>
						</Link>
					),
				}}
			/>
			<Tile href="/hsk" label="hsk" width={tileWidth} testID="tile-hsk">
				<View style={[styles.badge, {width: artSize * 0.8, height: artSize * 0.5, backgroundColor: colors.accent}]}>
					<Text style={[styles.badgeText, {fontSize: artSize * 0.2}]}>HSK</Text>
				</View>
			</Tile>
			<Tile href="/signs" label="signs" width={tileWidth} testID="tile-signs">
				<ArtWithText art={ART['home-signs']} text="出口" size={artSize} />
			</Tile>
			<Tile href="/notes" label="notes" width={tileWidth} testID="tile-notes">
				<ArtWithText art={ART['home-notes']} text={hanziFor({hanzi: '爱你', hanziTrad: '愛你'}, script)} size={artSize} />
			</Tile>
			<Tile href="/custom" label="custom" width={tileWidth} testID="tile-custom">
				<ArtWithText art={ART['home-custom']} size={artSize} />
			</Tile>
		</ScrollView>
	);
}

type TileProps = {href: Href; label: LabelKey; width: number; testID: string; children: ReactNode};

function Tile({href, label, width, testID, children}: TileProps) {
	const colors = useColors();
	return (
		<Link href={href} asChild>
			<Pressable style={StyleSheet.flatten([styles.tile, {width, backgroundColor: colors.surface}])} testID={testID}>
				<View style={styles.art}>{children}</View>
				<TriLabel label={label} size="large" />
			</Pressable>
		</Link>
	);
}

const styles = StyleSheet.create({
	grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 24, padding: 24},
	tile: {borderRadius: 24, padding: 24, alignItems: 'center', gap: 16},
	art: {flex: 1, alignItems: 'center', justifyContent: 'center'},
	badge: {borderRadius: 999, alignItems: 'center', justifyContent: 'center'},
	badgeText: {color: 'white', fontWeight: '900', letterSpacing: 2},
});
