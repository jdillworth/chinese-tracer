"""Builds assets/data/hanzi.sqlite from the sources listed in SOURCES.md.

Run from the repository root after `npm install` (stroke and dictionary data come from node_modules):

    python tools/data/build.py

The build fails loudly when data is missing; see BuildError messages.
"""

import hashlib
import json
import os
import re
import sqlite3
import subprocess
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import opencc

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(__file__).resolve().parent
SOURCES = DATA_DIR / 'sources'
STROKES_DIR = ROOT / 'node_modules' / 'hanzi-writer-data'
CEDICT_PATH = ROOT / 'node_modules' / 'cedict-json' / 'cedict.json'
LABELS_PATH = ROOT / 'src' / 'Labels.json'
OUTPUT = ROOT / 'assets' / 'data' / 'hanzi.sqlite'
TRAD_REVIEW = DATA_DIR / 'trad_review.md'
NO_STROKE_DATA = DATA_DIR / 'NO_STROKE_DATA.txt'

# hanzi-writer-data uses a y-up box; Hanzi Writer draws it with translate(0, 900) scale(1, -1).
Y_FLIP = 900
FORBIDDEN_TAGS = {'birthday', 'holiday'}
HSK30_BANDS = {'1-2': (1, 2), '1': (1, 1), '2': (2, 2), '3': (3, 3), '4': (4, 4), '5': (5, 5), '6': (6, 6), '7-9': (7, 9)}
# Tone sandhi readings that CEDICT doesn't list but learners' materials write.
SANDHI_READINGS = {'一': {'yí', 'yì'}, '不': {'bú'}}

TONE_MARKS = '\u0304\u0301\u030c\u0300'


class BuildError(Exception):
	pass


def isHanzi(char):
	return unicodedata.category(char) == 'Lo' and 'CJK' in unicodedata.name(char, '')


# ---------------------------------------------------------------- pinyin

def numberedToMarked(syllable):
	"""'lv4' -> 'lǜ', 'hao3' -> 'hǎo', 'ma5' -> 'ma', 'ng2' -> 'ńg'."""
	match = re.fullmatch(r'([a-zü:]+?)([1-5])', syllable.lower())
	if not match:
		return syllable.lower().replace('u:', 'ü')
	letters, tone = match.group(1).replace('u:', 'ü').replace('v', 'ü'), int(match.group(2))
	if tone == 5:
		return letters
	vowels = [i for i, c in enumerate(letters) if c in 'aeiouü']
	if 'a' in letters or 'e' in letters:
		index = letters.index('a' if 'a' in letters else 'e')
	elif 'ou' in letters:
		index = letters.index('o')
	else:
		index = vowels[-1] if vowels else 0
	return unicodedata.normalize('NFC', letters[:index + 1] + TONE_MARKS[tone - 1] + letters[index + 1:])


def stripTones(text):
	decomposed = unicodedata.normalize('NFD', text)
	return unicodedata.normalize('NFC', ''.join(c for c in decomposed if c not in '̄́̌̀'))


def hasTone(syllable):
	return stripTones(syllable) != syllable


# ---------------------------------------------------------------- loaders

def flipPath(path):
	"""Flips every y coordinate of an absolute M/L/Q/C/Z outline path."""
	tokens = re.findall(r'[MLQCZ]|-?\d+(?:\.\d+)?', path)
	if ''.join(re.findall(r'[A-Za-z]', path)) != ''.join(t for t in tokens if t.isalpha()):
		raise BuildError(f'Unexpected path command in {path[:60]}')
	out, coordinateIndex = [], 0
	for token in tokens:
		if token.isalpha():
			out.append(token)
			coordinateIndex = 0
			continue
		value = float(token)
		if coordinateIndex % 2:
			value = Y_FLIP - value
		out.append(f'{value:g}')
		coordinateIndex += 1
	return ' '.join(out)


def loadStrokes():
	if not STROKES_DIR.is_dir():
		raise BuildError(f'{STROKES_DIR} not found. Run npm install first.')
	strokes = {}
	for path in sorted(STROKES_DIR.glob('*.json')):
		if path.name == 'package.json':
			continue
		data = json.loads(path.read_text('utf-8'))
		if len(data['strokes']) != len(data['medians']):
			raise BuildError(f'{path.name}: stroke and median counts differ')
		strokes[path.stem] = [
			(flipPath(outline), [[x, Y_FLIP - y] for x, y in median])
			for outline, median in zip(data['strokes'], data['medians'])
		]
	return strokes


def loadCedict():
	entries = []
	for entry in json.loads(CEDICT_PATH.read_text('utf-8')):
		simplified, traditional = entry['simplified'], entry['traditional']
		if not all(isHanzi(c) for c in simplified + traditional):
			continue
		syllables = [numberedToMarked(s) for s in entry['pinyin'].split()]
		if len(syllables) != len(simplified):
			continue
		entries.append({
			'simplified': simplified,
			'traditional': traditional,
			'syllables': syllables,
			'isProperNoun': entry['pinyin'][:1].isupper(),
			'gloss': '; '.join(entry['english']),
		})
	return entries


def readCharList(path):
	chars = [line.strip() for line in path.read_text('utf-8').splitlines() if line.strip()]
	bad = [c for c in chars if len(c) != 1 or not isHanzi(c)]
	if bad:
		raise BuildError(f'{path}: lines that are not single hanzi: {bad[:5]}')
	return chars


def loadHsk():
	"""Returns rows of (char, version, level, levelMax, list, sort)."""
	rows = []
	for listName in ('handwriting', 'recognition'):
		directory = SOURCES / 'hsk30-2025' / listName
		for band, (level, levelMax) in HSK30_BANDS.items():
			path = directory / f'{band}.txt'
			if path.exists():
				rows += [(c, '3.0', level, levelMax, listName, i) for i, c in enumerate(readCharList(path))]
	# HSK 2.0 has no character list; a character belongs to the first level whose words use it.
	seen = set()
	for level in range(1, 7):
		words = [w.strip() for w in (SOURCES / 'hsk20' / f'{level}.txt').read_text('utf-8').splitlines() if w.strip()]
		newChars = [c for word in words for c in word if isHanzi(c) and not (c in seen or seen.add(c))]
		rows += [(c, '2.0', level, level, 'recognition', i) for i, c in enumerate(newChars)]
	return rows


def loadContent(path=DATA_DIR / 'content.json'):
	content = json.loads(path.read_text('utf-8'))
	items = [{**item, 'category': 'sign', 'subcategory': None} for item in content['signs']]
	for subcategory, notes in content['notes'].items():
		items += [{**item, 'category': 'note', 'subcategory': subcategory} for item in notes]
	for item in items:
		forbidden = FORBIDDEN_TAGS & set(item.get('tags', []))
		if forbidden:
			raise BuildError(f'Content item {item["id"]} is tagged {forbidden}; birthday and holiday notes are excluded')
	return items


def loadLabels():
	return json.loads(LABELS_PATH.read_text('utf-8'))


# ---------------------------------------------------------------- traditional forms

def loadTraditionalVariants():
	"""Simplified char -> all traditional forms OpenCC knows, most common first.

	Forms listed in NO_STROKE_DATA.txt are rare variants that hanzi-writer-data lacks; they are left out."""
	clib = Path(opencc.__file__).parent / 'clib'
	output = subprocess.run(
		[clib / 'bin' / 'opencc_dict', '-i', clib / 'share' / 'opencc' / 'STCharacters.ocd2', '-o', '/dev/stdout', '-f', 'ocd2', '-t', 'text'],
		env={**os.environ, 'LD_LIBRARY_PATH': str(clib / 'lib64')},
		capture_output=True, text=True, check=True,
	).stdout
	# OpenCC's own standard uses some older forms (爲, 牀); add each form as written in Taiwan and Hong Kong.
	regional = [opencc.OpenCC('t2tw'), opencc.OpenCC('t2hk')]
	variants = {}
	for line in output.splitlines():
		key, values = line.split('\t')
		forms = [converter.convert(form) for form in values.split(' ') for converter in regional]
		variants[key] = list(dict.fromkeys(forms))
	return variants


# ---------------------------------------------------------------- dictionary helpers

def loadSyllabusReadings():
	lines = (SOURCES / 'hsk30-readings.tsv').read_text('utf-8').splitlines()
	return dict(line.split('\t') for line in lines if line and not line.startswith('#'))


class Dictionary:
	def __init__(self, entries, syllabusReadings):
		self.syllabusReadings = syllabusReadings
		self.byWord = defaultdict(list)
		self.readings = defaultdict(Counter)
		for entry in entries:
			for key in {entry['simplified'], entry['traditional']}:
				self.byWord[key].append(entry)
			if entry['isProperNoun']:
				continue
			for i, syllable in enumerate(entry['syllables']):
				self.readings[entry['simplified'][i]][syllable] += 1
				self.readings[entry['traditional'][i]][syllable] += 1
		self.maxWordLength = max(len(key) for key in self.byWord)

	def handReadings(self, char):
		return set(self.readings[char]) | SANDHI_READINGS.get(char, set())

	def preferred(self, word):
		"""Preferred entry for a word: common words before proper nouns, then CEDICT order.

		Single characters prefer their HSK syllabus reading (还 hái), then the reading used most often
		inside other words (行 xíng over háng)."""
		entries = self.byWord.get(word, [])
		if len(word) == 1:
			counts = self.readings[word]
			syllabus = next((self.syllabusReadings[e['simplified']] for e in entries if e['simplified'] in self.syllabusReadings), None)
			return min(entries, key=lambda e: (
				e['syllables'][0] != syllabus,
				e['isProperNoun'],
				'variant of' in e['gloss'],
				-counts[e['syllables'][0]],
			), default=None)
		return min(entries, key=lambda e: (e['isProperNoun'], 'variant of' in e['gloss']), default=None)

	def segment(self, text):
		"""Greedy longest-match segmentation into (word, entry or None)."""
		i, segments = 0, []
		while i < len(text):
			for length in range(min(self.maxWordLength, len(text) - i), 0, -1):
				entry = self.preferred(text[i:i + length])
				if entry:
					segments.append((text[i:i + length], entry))
					i += length
					break
			else:
				segments.append((text[i], None))
				i += 1
		return segments


def alignPinyin(dictionary, hanzi, pinyin):
	"""Splits hand-entered pinyin into one syllable per character using each character's known readings."""
	text = unicodedata.normalize('NFC', pinyin.lower()).replace(' ', '').replace("'", '').replace('’', '')

	def align(charIndex, position):
		if charIndex == len(hanzi):
			return [] if position == len(text) else None
		readings = dictionary.handReadings(hanzi[charIndex])
		candidates = readings | {stripTones(r) for r in readings}
		for candidate in sorted(candidates, key=len, reverse=True):
			if text.startswith(candidate, position):
				rest = align(charIndex + 1, position + len(candidate))
				if rest is not None:
					return [candidate] + rest
		return None

	return align(0, 0)


def pinyinProblems(dictionary, hanzi, pinyin):
	"""Returns why hand-entered pinyin disagrees with CEDICT, or [] if it agrees."""
	hanziOnly = ''.join(c for c in hanzi if isHanzi(c))
	syllables = alignPinyin(dictionary, hanziOnly, pinyin)
	if syllables is None:
		return [f'{hanzi} {pinyin!r}: pinyin does not fit the characters\' CEDICT readings']
	problems, position = [], 0
	for word, entry in dictionary.segment(hanziOnly):
		for offset, char in enumerate(word):
			hand = syllables[position + offset]
			known = entry['syllables'][offset] if entry and len(word) > 1 else hand
			toneOnlyDifference = stripTones(hand) == stripTones(known) and (char in SANDHI_READINGS or not hasTone(hand))
			if hasTone(hand) and hand not in dictionary.handReadings(char):
				problems.append(f'{hanzi}: {hand!r} is not a CEDICT reading of {char}')
			elif hand != known and not toneOnlyDifference:
				problems.append(f'{hanzi}: {char} is {hand!r} but CEDICT reads {word} as {" ".join(entry["syllables"])}')
		position += len(word)
	return problems


# ---------------------------------------------------------------- build

SCHEMA = """
CREATE TABLE characters(char TEXT PRIMARY KEY, pinyin TEXT, definition TEXT, stroke_count INT NOT NULL);
CREATE TABLE strokes(char TEXT NOT NULL, idx INT NOT NULL, outline_path TEXT NOT NULL, median_json TEXT NOT NULL, PRIMARY KEY(char, idx));
CREATE TABLE hsk(char TEXT NOT NULL, version TEXT NOT NULL, level INT NOT NULL, level_max INT NOT NULL, list TEXT NOT NULL, sort INT NOT NULL);
CREATE INDEX hsk_level ON hsk(version, list, level);
CREATE TABLE hsk_trad(char TEXT NOT NULL, trad TEXT NOT NULL, sort INT NOT NULL, PRIMARY KEY(char, trad));
CREATE TABLE words(simplified TEXT NOT NULL, traditional TEXT NOT NULL, pinyin TEXT NOT NULL, gloss TEXT NOT NULL);
CREATE INDEX words_simplified ON words(simplified);
CREATE INDEX words_traditional ON words(traditional);
CREATE TABLE content_items(id TEXT PRIMARY KEY, category TEXT NOT NULL, subcategory TEXT, hanzi TEXT NOT NULL, hanzi_trad TEXT NOT NULL,
	pinyin TEXT NOT NULL, english TEXT NOT NULL, art_asset TEXT, sort INT NOT NULL);
"""


def build(output=OUTPUT):
	strokes = loadStrokes()
	dictionary = Dictionary(loadCedict(), loadSyllabusReadings())
	hsk = loadHsk()
	content = loadContent()
	labels = loadLabels()
	toTraditional = opencc.OpenCC('s2tw')
	tradVariants = loadTraditionalVariants()

	for item in content:
		item['hanziTrad'] = item.get('hanziTrad') or toTraditional.convert(item['hanzi'])

	hskChars = sorted({row[0] for row in hsk})
	knownMissing = set(NO_STROKE_DATA.read_text('utf-8').split()) if NO_STROKE_DATA.exists() else set()
	hskTrad = {c: [form for form in tradVariants.get(c, [c]) if form not in knownMissing] for c in hskChars}

	required = {c for item in content for c in item['hanzi'] + item['hanziTrad'] if isHanzi(c)}
	required |= set(hskChars) | {t for forms in hskTrad.values() for t in forms}
	missing = sorted(required - strokes.keys())
	if missing:
		raise BuildError(f'{len(missing)} characters have no stroke data in hanzi-writer-data: {"".join(missing)}')

	problems = [p for item in content for p in pinyinProblems(dictionary, item['hanzi'], item['pinyin'])]
	problems += [p for label in labels.values() for p in pinyinProblems(dictionary, label['hanzi'], label['pinyin'])]
	if problems:
		raise BuildError('Hand-entered pinyin disagrees with CEDICT:\n  ' + '\n  '.join(problems))

	output.parent.mkdir(parents=True, exist_ok=True)
	output.unlink(missing_ok=True)
	db = sqlite3.connect(output)
	db.executescript(SCHEMA)
	for char in sorted(strokes):
		entry = dictionary.preferred(char)
		db.execute('INSERT INTO characters VALUES (?, ?, ?, ?)', (
			char,
			entry['syllables'][0] if entry else None,
			entry['gloss'] if entry else None,
			len(strokes[char]),
		))
		db.executemany('INSERT INTO strokes VALUES (?, ?, ?, ?)', [
			(char, i, outline, json.dumps(median, separators=(',', ':')))
			for i, (outline, median) in enumerate(strokes[char])
		])
	db.executemany('INSERT INTO hsk VALUES (?, ?, ?, ?, ?, ?)', hsk)
	db.executemany('INSERT INTO hsk_trad VALUES (?, ?, ?)', [
		(c, trad, i) for c, forms in hskTrad.items() for i, trad in enumerate(forms)
	])
	# Rows go in preferred order so the first row for a word is the reading to show.
	bySimplified = defaultdict(list)
	for key, entries in dictionary.byWord.items():
		for entry in entries:
			if entry['simplified'] == key:
				bySimplified[key].append(entry)
	for key in sorted(bySimplified):
		preferred = dictionary.preferred(key)
		db.executemany('INSERT INTO words VALUES (?, ?, ?, ?)', [
			(e['simplified'], e['traditional'], ' '.join(e['syllables']), e['gloss'])
			for e in sorted(bySimplified[key], key=lambda e: e is not preferred)
		])
	db.executemany('INSERT INTO content_items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
		(item['id'], item['category'], item['subcategory'], item['hanzi'], item['hanziTrad'], item['pinyin'], item['english'], item.get('art'), i)
		for i, item in enumerate(content)
	])
	db.commit()
	db.execute('VACUUM')
	db.close()
	# The app copies the database under a name that includes this version, so a new build replaces the old copy.
	version = hashlib.sha256(output.read_bytes()).hexdigest()[:12]
	output.with_suffix('.version.json').write_text(json.dumps({'version': version}) + '\n', 'utf-8')
	writeTradReview(content, labels, toTraditional, hskTrad)


def writeTradReview(content, labels, toTraditional, hskTrad):
	lines = [
		'# Traditional forms for review',
		'',
		'Generated by build.py. Check each traditional form, and fix any wrong one with a `hanziTrad` field in',
		'content.json (content) or Labels.json (labels). Label rows marked ⚠ differ from OpenCC s2tw (Taiwan standard).',
		'',
		'## Content items',
		'',
		'| id | simplified | traditional |',
		'|---|---|---|',
	]
	lines += [f'| {item["id"]} | {item["hanzi"]} | {item["hanziTrad"]} |' for item in content]
	lines += ['', '## UI labels', '', '| key | simplified | traditional |', '|---|---|---|']
	for key, label in labels.items():
		flag = '' if toTraditional.convert(label['hanzi']) == label['hanziTrad'] else ' ⚠'
		lines.append(f'| {key} | {label["hanzi"]} | {label["hanziTrad"]}{flag} |')
	multiple = {c: forms for c, forms in hskTrad.items() if len(forms) > 1}
	lines += ['', f'## HSK characters with more than one traditional form ({len(multiple)})', '', 'Each form gets its own grid cell.', '']
	lines += [f'- {c}: {" ".join(forms)}' for c, forms in multiple.items()]
	lines += ['', '## Rare variants left out (no stroke data, listed in NO_STROKE_DATA.txt)', '', NO_STROKE_DATA.read_text('utf-8').strip()]
	TRAD_REVIEW.write_text('\n'.join(lines) + '\n', 'utf-8')


if __name__ == '__main__':
	try:
		build(Path(sys.argv[1]) if len(sys.argv) > 1 else OUTPUT)
	except BuildError as error:
		sys.exit(f'build.py: {error}')
	print(f'Wrote {OUTPUT.relative_to(ROOT)}')
