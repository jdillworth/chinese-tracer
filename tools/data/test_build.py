import json
import re
import sqlite3

import pytest

import build


@pytest.fixture(scope='session')
def databasePath(tmp_path_factory):
	path = tmp_path_factory.mktemp('data') / 'hanzi.sqlite'
	build.build(path)
	return path


@pytest.fixture(scope='session')
def db(databasePath):
	return sqlite3.connect(databasePath)


def medianOf(db, char, index):
	return json.loads(db.execute('SELECT median_json FROM strokes WHERE char = ? AND idx = ?', (char, index)).fetchone()[0])


def test_yi_is_one_left_to_right_stroke(db):
	assert db.execute("SELECT stroke_count FROM characters WHERE char = '一'").fetchone() == (1,)
	median = medianOf(db, '一', 0)
	assert median[0][0] < median[-1][0]
	assert 300 < median[0][1] < 700


def test_y_axis_points_down(db):
	# 二's first stroke is the short top one.
	assert medianOf(db, '二', 0)[0][1] < medianOf(db, '二', 1)[0][1]
	# 丨 is drawn top to bottom.
	median = medianOf(db, '丨', 0)
	assert median[0][1] < median[-1][1]


def test_outline_paths_are_flipped_with_the_medians(db):
	outline = db.execute("SELECT outline_path FROM strokes WHERE char = '二' AND idx = 0").fetchone()[0]
	ys = [float(y) for y in re.findall(r'-?\d+(?:\.\d+)? (-?\d+(?:\.\d+)?)', outline)]
	assert min(ys) < medianOf(db, '二', 0)[0][1] < max(ys)


def test_hsk_counts_match_sources_md(db):
	documented = {}
	for line in (build.DATA_DIR / 'SOURCES.md').read_text('utf-8').splitlines():
		match = re.fullmatch(r'\| (\d\.\d) \| (\w+) \| (\d)(?:–(\d))? \| (\d+) \|', line)
		if match:
			version, listName, level, levelMax, count = match.groups()
			documented[(version, listName, int(level), int(levelMax or level))] = int(count)
	actual = {
		row[:4]: row[4]
		for row in db.execute('SELECT version, list, level, level_max, COUNT(*) FROM hsk GROUP BY 1, 2, 3, 4')
	}
	assert documented
	assert actual == documented


def test_every_content_character_has_stroke_data_in_both_scripts(db):
	for hanzi, hanziTrad in db.execute('SELECT hanzi, hanzi_trad FROM content_items'):
		for char in hanzi + hanziTrad:
			assert db.execute('SELECT 1 FROM strokes WHERE char = ?', (char,)).fetchone(), char


def test_every_hsk_form_has_stroke_data(db):
	missing = db.execute(
		'SELECT char FROM hsk WHERE char NOT IN (SELECT char FROM strokes) '
		'UNION SELECT trad FROM hsk_trad WHERE trad NOT IN (SELECT char FROM strokes)'
	).fetchall()
	assert missing == []


def test_hsk_characters_keep_every_traditional_form(db):
	forms = [trad for (trad,) in db.execute("SELECT trad FROM hsk_trad WHERE char = '发' ORDER BY sort")]
	assert set(forms) == {'發', '髮'}


@pytest.fixture(scope='module')
def dictionary():
	return build.Dictionary(build.loadCedict(), build.loadSyllabusReadings())


def test_curated_pinyin_matches_cedict(dictionary):
	items = build.loadContent() + list(build.loadLabels().values())
	assert [p for item in items for p in build.pinyinProblems(dictionary, item['hanzi'], item['pinyin'])] == []


@pytest.mark.parametrize('hanzi, pinyin', [
	('出口', 'chūkòu'),  # wrong tone
	('银行', 'yínxíng'),  # right reading of 行, wrong for this word
	('出口', 'chūkǒu le'),  # extra syllable
])
def test_wrong_pinyin_is_reported(dictionary, hanzi, pinyin):
	assert build.pinyinProblems(dictionary, hanzi, pinyin)


def test_tone_sandhi_and_neutral_tones_are_accepted(dictionary):
	assert build.pinyinProblems(dictionary, '一家人', 'yì jiā rén') == []
	assert build.pinyinProblems(dictionary, '不对', 'bú duì') == []
	assert build.pinyinProblems(dictionary, '晚安', "wǎn'ān") == []


def test_single_characters_use_the_syllabus_reading(db):
	assert db.execute("SELECT pinyin FROM characters WHERE char = '还'").fetchone() == ('hái',)
	assert db.execute("SELECT pinyin FROM characters WHERE char = '還'").fetchone() == ('hái',)


@pytest.mark.parametrize('tag', ['birthday', 'holiday'])
def test_birthday_and_holiday_notes_are_rejected(tmp_path, tag):
	path = tmp_path / 'content.json'
	path.write_text(json.dumps({'signs': [], 'notes': {'family': [
		{'id': 'x', 'hanzi': '生日快乐', 'pinyin': 'shēngrì kuàilè', 'english': 'x', 'tags': [tag]},
	]}}), 'utf-8')
	with pytest.raises(build.BuildError):
		build.loadContent(path)


def test_shipped_content_has_no_birthday_or_holiday_notes():
	assert all(not build.FORBIDDEN_TAGS & set(item.get('tags', [])) for item in build.loadContent())


@pytest.mark.parametrize('numbered, marked', [
	('hao3', 'hǎo'), ('lu:4', 'lǜ'), ('gou3', 'gǒu'), ('liu2', 'liú'), ('gui4', 'guì'), ('ma5', 'ma'), ('ng2', 'ńg'),
])
def test_numbered_pinyin_becomes_tone_marks(numbered, marked):
	assert build.numberedToMarked(numbered) == marked


def test_build_is_deterministic(databasePath, tmp_path):
	again = tmp_path / 'again.sqlite'
	build.build(again)
	assert again.read_bytes() == databasePath.read_bytes()
