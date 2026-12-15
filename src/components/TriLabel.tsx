import {StyleSheet, Text, View, type TextStyle} from 'react-native';

import {LABELS, type Label, type LabelKey} from '../labels';
import {useSettings, type Script} from '../settings';
import {useColors} from '../theme';

const SIZES = {
	large: {hanzi: 34, pinyin: 17, english: 15},
	medium: {hanzi: 22, pinyin: 14, english: 13},
	small: {hanzi: 16, pinyin: 12, english: 11},
};

type TriLabelProps = {
	label: Label | LabelKey;
	size?: keyof typeof SIZES;
	/** One line: 出口 chūkǒu · Exit */
	compact?: boolean;
	align?: 'center' | 'left';
	color?: string;
	/** Always show the characters, e.g. for content items, whatever the label settings say. */
	alwaysHanzi?: boolean;
};

export function hanziFor(label: Pick<Label, 'hanzi' | 'hanziTrad'>, script: Script) {
	return script === 'traditional' ? label.hanziTrad : label.hanzi;
}

/** A label in characters, pinyin and English, each line switchable in Settings. */
export function TriLabel({label, size = 'medium', compact = false, align = 'center', color, alwaysHanzi = false}: TriLabelProps) {
	const {script, labelLines} = useSettings();
	const colors = useColors();
	const {en, pinyin} = typeof label === 'string' ? LABELS[label] : label;
	const hanzi = hanziFor(typeof label === 'string' ? LABELS[label] : label, script);
	const sizes = SIZES[size];
	const textAlign: TextStyle['textAlign'] = align;
	const hanziText = (labelLines.hanzi || alwaysHanzi) && (
		<Text
			style={[styles.hanzi, {fontSize: sizes.hanzi, color: color ?? colors.text, textAlign}]}
			accessibilityLanguage={script === 'traditional' ? 'zh-Hant' : 'zh-Hans'}
			maxFontSizeMultiplier={1.5}
		>
			{hanzi}
		</Text>
	);
	// Screen readers read the characters in Mandarin; pinyin would be read as English, so it's hidden from them.
	const pinyinText = labelLines.pinyin && pinyin !== '' && (
		<Text
			style={{fontSize: sizes.pinyin, color: color ?? colors.muted, textAlign}}
			accessibilityElementsHidden
			importantForAccessibility="no"
			maxFontSizeMultiplier={2}
		>
			{pinyin}
		</Text>
	);
	const englishText = labelLines.english && en !== '' && (
		<Text style={{fontSize: sizes.english, color: color ?? colors.muted, textAlign}} maxFontSizeMultiplier={2}>
			{en}
		</Text>
	);
	if (compact) {
		return (
			<View style={styles.row}>
				{hanziText}
				{pinyinText}
				{englishText && (hanziText || pinyinText) && <Text style={{color: colors.muted}}>·</Text>}
				{englishText}
			</View>
		);
	}
	return (
		<View style={{alignItems: align === 'center' ? 'center' : 'flex-start'}}>
			{hanziText}
			{pinyinText}
			{englishText}
		</View>
	);
}

const styles = StyleSheet.create({
	hanzi: {fontWeight: '500'},
	row: {flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap'},
});
