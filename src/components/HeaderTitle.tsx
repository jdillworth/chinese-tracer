import type {Label, LabelKey} from '../labels';
import {TriLabel} from './TriLabel';

/** A header title option that shows a label on one line. */
export function headerTitle(label: Label | LabelKey) {
	return function HeaderTitle() {
		return <TriLabel label={label} size="small" compact />;
	};
}
