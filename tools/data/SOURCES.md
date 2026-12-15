# Data sources

Everything in `assets/data/hanzi.sqlite` comes from the sources below. `build.py` reads the npm packages from
`node_modules` (versions pinned in `package-lock.json`) and the small lists vendored in `sources/`.

| Data | Source | Version / fetched | License |
|---|---|---|---|
| Stroke outlines and medians | [`hanzi-writer-data`](https://github.com/chanind/hanzi-writer-data) (npm), derived from Make Me a Hanzi and Arphic fonts | 2.0.1 | Arphic Public License (`ARPHICPL.TXT`, shipped in the app) |
| Word and character pinyin, glosses | [CC-CEDICT](https://cc-cedict.org) via [`cedict-json`](https://github.com/matt-tingen/cedict-json) (npm) | 1.3.20251213 (CEDICT of 2025-12-13) | CC BY-SA 4.0 |
| Simplified → traditional | [OpenCC](https://github.com/BYVoid/OpenCC) Python package (`requirements.txt`): `s2tw` for phrases, `STCharacters` plus `t2tw`/`t2hk` for every form of a single character | 1.4.2 | Apache 2.0 |
| HSK 3.0 handwriting and recognition character lists (2025 revised syllabus, 新版HSK考试大纲) | [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0), `New HSK (2025)/HSK Handwritten` and `HSK Hanzi`; vendored in `sources/hsk30-2025/` | fetched 2026-12-15 | CC BY-SA 4.0 (Mani); the lists themselves come from the official syllabus |
| HSK 3.0 single-character syllabus readings (picks 还 hái over huán) | [ivankra/hsk30](https://github.com/ivankra/hsk30) `hsk30-expanded.csv`; vendored as `sources/hsk30-readings.tsv` | fetched 2026-12-15 | MIT |
| HSK 2.0 word lists, levels 1–6 | [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) `wordlists/exclusive/old/*.json` (simplified column only); vendored in `sources/hsk20/` | fetched 2026-12-15 | MIT |

## HSK character counts

`test_build.py` checks the built database against this table.

HSK 3.0 doesn't split the handwriting list for levels 1–2, or either list for levels 7–9, so those are bands.
HSK 2.0 has no official character list: a character's level is the first level whose words use it.

| version | list | level | count |
|---|---|---|---|
| 3.0 | handwriting | 1–2 | 100 |
| 3.0 | handwriting | 3 | 150 |
| 3.0 | handwriting | 4 | 150 |
| 3.0 | handwriting | 5 | 150 |
| 3.0 | handwriting | 6 | 150 |
| 3.0 | handwriting | 7–9 | 500 |
| 3.0 | recognition | 1 | 246 |
| 3.0 | recognition | 2 | 125 |
| 3.0 | recognition | 3 | 284 |
| 3.0 | recognition | 4 | 441 |
| 3.0 | recognition | 5 | 431 |
| 3.0 | recognition | 6 | 413 |
| 3.0 | recognition | 7–9 | 1148 |
| 2.0 | recognition | 1 | 178 |
| 2.0 | recognition | 2 | 168 |
| 2.0 | recognition | 3 | 272 |
| 2.0 | recognition | 4 | 453 |
| 2.0 | recognition | 5 | 639 |
| 2.0 | recognition | 6 | 922 |

### Still to cross-check by hand

- **HSK 3.0 (2025):** the counts above are from the vendored lists. They have not yet been checked against the official
  syllabus PDF, which this build environment couldn't reach. The handwriting total (1200) matches the 2021 standard's
  total, but the 2025 revision assigns characters to levels differently (594 of the 1200 differ from the 2021 list).
- **HSK 2.0:** commonly quoted cumulative counts are 174 / 347 / 617 / 1064 / 1685 / 2663. The derived counts here
  are 178 / 346 / 618 / 1071 / 1710 / 2632 cumulative, because they come from the word lists.

## Traditional forms

Single HSK characters keep every traditional form OpenCC knows, as written in Taiwan and Hong Kong (发 → 發 髮).
`NO_STROKE_DATA.txt` lists rare variant forms that hanzi-writer-data has no strokes for; they are left out. The build
fails for any other character without stroke data. `trad_review.md` lists every curated traditional form for sign-off.
