import {useColorScheme} from 'react-native';

const LIGHT = {
	background: '#F7F5F0',
	surface: '#FFFFFF',
	text: '#1D1B18',
	muted: '#6E6A63',
	faint: '#D9D4CA',
	accent: '#C8372D',
	paper: '#F3EEE3',
	recess: '#E4DDCE',
	ink: '#141414',
	wrong: '#D32F2F',
};

const DARK: typeof LIGHT = {
	background: '#121212',
	surface: '#1E1E1E',
	text: '#F2F0EB',
	muted: '#A39E95',
	faint: '#3A3833',
	accent: '#EF6A5E',
	paper: '#2A2824',
	recess: '#1F1D1A',
	ink: '#F2F0EB',
	wrong: '#FF6B6B',
};

/** Paper mode ignores the system theme: white strokes on black, or the inverse. */
export const PAPER = {
	background: '#000000',
	strokes: '#FFFFFF',
	grid: '#262626',
};

export type Colors = typeof LIGHT;

export function useColors() {
	return useColorScheme() === 'dark' ? DARK : LIGHT;
}
