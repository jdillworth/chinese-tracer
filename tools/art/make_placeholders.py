"""Draws placeholder art with the same file names and text-box sidecars as the final art.

Every piece has a blank text area; the app draws hanzi into the box from stroke data.
Replace each PNG with the final art and adjust its sidecar's box to match.

    python3 tools/art/make_placeholders.py
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[2] / 'assets' / 'art'
SIZE = 512
SIGN_COLOURS = {
	'sign-green': ('#1E8E3E', 'white'),
	'sign-blue': ('#1A5FB4', 'white'),
	'sign-white': ('#F4F4F4', 'black'),
	'sign-red': ('#C62828', 'white'),
	'sign-yellow': ('#F9C80E', 'black'),
}


def save(name, image, box, textColor):
	image.save(ART / f'{name}.png')
	(ART / f'{name}.json').write_text(json.dumps({**box, 'textColor': textColor}, indent='\t') + '\n')


def sign(colour):
	image = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
	draw = ImageDraw.Draw(image)
	draw.rectangle((246, 300, 266, 500), fill='#555555')
	draw.rounded_rectangle((32, 112, 480, 336), radius=24, fill=colour, outline='#222222', width=10)
	return image


def main():
	ART.mkdir(parents=True, exist_ok=True)
	for name, (colour, textColor) in SIGN_COLOURS.items():
		save(name, sign(colour), {'x': 0.12, 'y': 0.27, 'width': 0.76, 'height': 0.33, 'rotation': 0}, textColor)

	signs = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
	signs.alpha_composite(sign('#1A5FB4').resize((300, 300)), (190, 20))
	signs.alpha_composite(sign('#1E8E3E').resize((380, 380)), (20, 120))
	save('home-signs', signs, {'x': 0.12, 'y': 0.44, 'width': 0.56, 'height': 0.23, 'rotation': 0}, 'white')

	note = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
	draw = ImageDraw.Draw(note)
	draw.polygon([(80, 80), (440, 80), (440, 360), (360, 440), (80, 440)], fill='#FFE066', outline='#C9A400')
	draw.polygon([(440, 360), (360, 440), (360, 360)], fill='#E6C547')
	draw.ellipse((380, 100, 410, 130), fill='#E03131')
	note = note.rotate(-6, resample=Image.BICUBIC)
	save('home-notes', note, {'x': 0.22, 'y': 0.34, 'width': 0.56, 'height': 0.3, 'rotation': -6}, 'black')

	custom = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
	draw = ImageDraw.Draw(custom)
	draw.rectangle((150, 320, 166, 470), fill='#333333')
	draw.polygon([(180, 300), (420, 60), (460, 100), (220, 340), (170, 350)], fill='#F2A93B', outline='#8A5A12')
	save('home-custom', custom, {'x': 0, 'y': 0, 'width': 0, 'height': 0, 'rotation': 0}, 'black')


if __name__ == '__main__':
	main()
