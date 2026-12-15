import {Pressable, StyleSheet, View} from 'react-native';

import type {Label, LabelKey} from '../labels';
import {useColors} from '../theme';
import {TriLabel} from './TriLabel';

type SegmentedProps<T> = {
	options: readonly {value: T; label: Label | LabelKey}[];
	value: T;
	onChange: (value: T) => void;
	testID?: string;
};

export function Segmented<T extends string | number>({options, value, onChange, testID}: SegmentedProps<T>) {
	const colors = useColors();
	return (
		<View style={[styles.row, {backgroundColor: colors.faint}]} accessibilityRole="tablist" testID={testID}>
			{options.map((option) => {
				const selected = option.value === value;
				return (
					<Pressable
						key={option.value}
						onPress={() => onChange(option.value)}
						style={[styles.segment, selected && {backgroundColor: colors.surface}]}
						accessibilityRole="tab"
						accessibilityState={{selected}}
						testID={testID && `${testID}-${option.value}`}
					>
						<TriLabel label={option.label} size="small" compact />
					</Pressable>
				);
			})}
		</View>
	);
}

const styles = StyleSheet.create({
	row: {flexDirection: 'row', borderRadius: 10, padding: 3, gap: 3, alignSelf: 'center'},
	segment: {paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignItems: 'center', justifyContent: 'center'},
});
