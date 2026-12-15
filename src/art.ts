export type TextBox = {x: number; y: number; width: number; height: number; rotation: number; textColor: string};
export type Art = {
	/** A bundled image module from require(). */
	image: number;
	box: TextBox;
};

/** Art files and their text-box sidecars; see assets/art/MANIFEST.md. */
export const ART = {
	'home-signs': {image: require('../assets/art/home-signs.png'), box: require('../assets/art/home-signs.json')},
	'home-notes': {image: require('../assets/art/home-notes.png'), box: require('../assets/art/home-notes.json')},
	'home-custom': {image: require('../assets/art/home-custom.png'), box: require('../assets/art/home-custom.json')},
	'sign-green': {image: require('../assets/art/sign-green.png'), box: require('../assets/art/sign-green.json')},
	'sign-blue': {image: require('../assets/art/sign-blue.png'), box: require('../assets/art/sign-blue.json')},
	'sign-white': {image: require('../assets/art/sign-white.png'), box: require('../assets/art/sign-white.json')},
	'sign-red': {image: require('../assets/art/sign-red.png'), box: require('../assets/art/sign-red.json')},
	'sign-yellow': {image: require('../assets/art/sign-yellow.png'), box: require('../assets/art/sign-yellow.json')},
} satisfies Record<string, Art>;

export type ArtName = keyof typeof ART;

export function artNamed(name: string): Art {
	if (!(name in ART)) {
		throw new Error(`No art named "${name}"; see assets/art/MANIFEST.md`);
	}
	return ART[name as ArtName];
}
