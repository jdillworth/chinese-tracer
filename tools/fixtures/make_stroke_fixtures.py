"""Writes synthetic stroke fixtures for the stroke matcher tests.

These are generated from the reference medians with seeded noise, so they stand in for real recordings
until real ones are captured (writing mode logs each stroke's points in development builds).

    python tools/fixtures/make_stroke_fixtures.py
"""

import json
import math
import random
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATABASE = ROOT / 'assets' / 'data' / 'hanzi.sqlite'
OUTPUT = ROOT / 'src' / 'core' / 'matching' / '__fixtures__' / 'strokes.json'
CHARACTERS = '一二三人大小中口日月我你好爱学生不是的了水火山木心永回家字门'


def resample(points, count):
	lengths = [math.dist(a, b) for a, b in zip(points, points[1:])]
	total = sum(lengths)
	result, segment, travelled = [points[0]], 0, 0
	for i in range(1, count - 1):
		target = total * i / (count - 1)
		while travelled + lengths[segment] < target:
			travelled += lengths[segment]
			segment += 1
		t = (target - travelled) / lengths[segment]
		a, b = points[segment], points[segment + 1]
		result.append([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
	return result + [points[-1]]


def handDrawn(median, rng, wobble, offset, scale):
	"""A median as a hand might draw it: denser points, shifted, scaled about its centre and wobbly."""
	length = sum(math.dist(a, b) for a, b in zip(median, median[1:]))
	# Touch sampling gives more points on longer strokes, and a hand wobbles less on short ones.
	points = resample(median, max(6, round(length / 25)))
	wobble = min(wobble, length * 0.04)
	cx = sum(p[0] for p in points) / len(points)
	cy = sum(p[1] for p in points) / len(points)
	dx, dy = offset
	drift = [0.0, 0.0]
	out = []
	for x, y in points:
		drift = [drift[0] * 0.7 + rng.gauss(0, wobble), drift[1] * 0.7 + rng.gauss(0, wobble)]
		out.append([round(cx + (x - cx) * scale + dx + drift[0]), round(cy + (y - cy) * scale + dy + drift[1])])
	return out


def meanDistance(a, b):
	return sum(min(math.dist(p, q) for q in b) for p in a) / len(a)


def main():
	db = sqlite3.connect(DATABASE)
	rng = random.Random(20261215)
	fixtures = []
	for char in CHARACTERS:
		medians = [json.loads(m) for (m,) in db.execute('SELECT median_json FROM strokes WHERE char = ? ORDER BY idx', (char,))]
		cases = []
		for index, median in enumerate(medians):
			cases.append({'name': 'correct', 'stroke': index, 'points': handDrawn(median, rng, 6, (rng.uniform(-20, 20), rng.uniform(-20, 20)), rng.uniform(0.95, 1.05)), 'outcome': 'match'})
			cases.append({'name': 'sloppy but acceptable', 'stroke': index, 'points': handDrawn(median, rng, 14, (rng.uniform(-60, 60), rng.uniform(-60, 60)), rng.uniform(0.85, 1.15)), 'outcome': 'match'})
			# Skip reversals that look like a different stroke drawn forwards.
			lookalike = any(math.dist(m[0], median[-1]) < 250 and math.dist(m[-1], median[0]) < 250 for m in medians)
			if math.dist(median[0], median[-1]) > 150 and not lookalike:
				cases.append({'name': 'reversed', 'stroke': index, 'points': handDrawn(median, rng, 6, (0, 0), 1)[::-1], 'outcome': 'wrongDirection'})
			later = [m for m in medians[index + 1:] if meanDistance(resample(m, 20), resample(median, 20)) > 250]
			if later:
				cases.append({'name': 'later stroke first', 'stroke': index, 'points': handDrawn(later[0], rng, 6, (0, 0), 1), 'outcome': 'wrongOrder'})
		# A stroke across empty space: below the character box, far from every median.
		cases.append({'name': 'far off', 'stroke': 0, 'points': [[100 + 40 * i, 1300 + rng.randint(-10, 10)] for i in range(20)], 'outcome': 'tooFarOff'})
		fixtures.append({'char': char, 'medians': medians, 'cases': cases})
	OUTPUT.write_text(json.dumps(fixtures, ensure_ascii=False, separators=(',', ':')) + '\n', 'utf-8')
	print(f'Wrote {sum(len(f["cases"]) for f in fixtures)} cases for {len(fixtures)} characters')


if __name__ == '__main__':
	main()
