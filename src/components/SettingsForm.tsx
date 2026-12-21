import {Link} from 'expo-router';
import type {ReactNode} from 'react';
import {Pressable, StyleSheet, Switch, View} from 'react-native';

import type {LabelKey} from '../labels';
import {updateSettings, useSettings, type LabelLine, type Settings} from '../settings';
import {useColors} from '../theme';
import {Segmented} from './Segmented';
import {TriLabel} from './TriLabel';

export type SettingsSection = 'script' | 'general' | 'tracing' | 'writing';

function Row({label, children}: {label: LabelKey; children: ReactNode}) {
	const colors = useColors();
	return (
		<View style={[styles.row, {borderColor: colors.faint}]}>
			<TriLabel label={label} size="small" compact align="left" />
			{children}
		</View>
	);
}

function Toggle({label, setting}: {label: LabelKey; setting: 'guideGrid' | 'strokeNumbers' | 'invert' | 'stylusOnly'}) {
	const settings = useSettings();
	return (
		<Row label={label}>
			<Switch value={settings[setting]} onValueChange={(value) => updateSettings({[setting]: value})} testID={`setting-${setting}`} />
		</Row>
	);
}

const LABEL_LINES: {line: LabelLine; label: LabelKey}[] = [
	{line: 'hanzi', label: 'characters'},
	{line: 'pinyin', label: 'pinyin'},
	{line: 'english', label: 'english'},
];

/** Settings rows; the Practice screen's sheet shows a subset. */
export function SettingsForm({sections}: {sections: readonly SettingsSection[]}) {
	const settings = useSettings();
	const colors = useColors();
	const setLabelLine = (line: LabelLine, on: boolean) => {
		const labelLines = {...settings.labelLines, [line]: on};
		// At least one line has to stay on.
		if (Object.values(labelLines).some(Boolean)) {
			updateSettings({labelLines});
		}
	};
	return (
		<View style={styles.form}>
			{sections.includes('script') && (
				<Row label="script">
					<Segmented<Settings['script']>
						options={[
							{value: 'simplified', label: 'simplified'},
							{value: 'traditional', label: 'traditional'},
						]}
						value={settings.script}
						onChange={(script) => updateSettings({script})}
						testID="setting-script"
					/>
				</Row>
			)}
			{sections.includes('general') && (
				<>
					<Row label="hskVersion">
						<Segmented<Settings['hskVersion']>
							options={[
								{value: '3.0', label: {en: 'HSK 3.0', pinyin: '', hanzi: 'HSK 3.0', hanziTrad: 'HSK 3.0'}},
								{value: '2.0', label: {en: 'HSK 2.0', pinyin: '', hanzi: 'HSK 2.0', hanziTrad: 'HSK 2.0'}},
							]}
							value={settings.hskVersion}
							onChange={(hskVersion) => updateSettings({hskVersion})}
						/>
					</Row>
					<Row label="labelLines">
						<View style={styles.lines}>
							{LABEL_LINES.map(({line, label}) => (
								<View key={line} style={styles.line}>
									<TriLabel label={label} size="small" />
									<Switch value={settings.labelLines[line]} onValueChange={(on) => setLabelLine(line, on)} />
								</View>
							))}
						</View>
					</Row>
				</>
			)}
			{sections.includes('tracing') && (
				<>
					<Row label="playback">
						<Segmented<NonNullable<Settings['playback']>>
							options={[
								{value: 'together', label: 'together'},
								{value: 'sequential', label: 'oneByOne'},
								{value: 'static', label: 'still'},
							]}
							value={settings.playback ?? 'together'}
							onChange={(playback) => updateSettings({playback})}
						/>
					</Row>
					<Toggle label="guideGrid" setting="guideGrid" />
					<Toggle label="strokeNumbers" setting="strokeNumbers" />
					<Toggle label="invert" setting="invert" />
					<Row label="strokeWeight">
						<Segmented
							options={[0, 1, 2, 3].map((weight) => ({
								value: weight,
								label: {en: String(weight), pinyin: '', hanzi: String(weight), hanziTrad: String(weight)},
							}))}
							value={settings.strokeWeight}
							onChange={(strokeWeight) => updateSettings({strokeWeight})}
						/>
					</Row>
				</>
			)}
			{sections.includes('writing') && (
				<>
					<Toggle label="stylusOnly" setting="stylusOnly" />
					<Row label="autoAdvance">
						<Segmented<Settings['autoAdvance']>
							options={([0, 1, 3, 5, 10] as const).map((count) => ({
								value: count,
								label: count === 0 ? 'off' : {en: `×${count}`, pinyin: '', hanzi: `×${count}`, hanziTrad: `×${count}`},
							}))}
							value={settings.autoAdvance}
							onChange={(autoAdvance) => updateSettings({autoAdvance})}
						/>
					</Row>
				</>
			)}
			{sections.includes('general') && (
				<Link href="/acknowledgements" asChild>
					<Pressable style={StyleSheet.flatten([styles.row, {borderColor: colors.faint}])} testID="acknowledgements">
						<TriLabel label="acknowledgements" size="small" compact align="left" />
					</Pressable>
				</Link>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	form: {gap: 4},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		flexWrap: 'wrap',
		gap: 12,
		paddingVertical: 12,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	lines: {flexDirection: 'row', gap: 16},
	line: {alignItems: 'center', gap: 4},
});
