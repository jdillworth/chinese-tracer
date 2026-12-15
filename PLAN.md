# PLAN.md — Hanzi Tracing & Writing Practice App (working title: "Trace 描红")

> Instructions for the coding agent: build this in the milestone order below. Finish each milestone's acceptance criteria and tests before you start the next one. Product decisions are settled in §9; stop and ask if something not covered there blocks you. Don't invent character data. All stroke, pinyin and HSK data comes from the build-time data pipeline (Milestone 0).

---

## 1. Product summary

This is a tablet-first app for learners of Chinese who want to practise writing characters by hand. The user picks content (an HSK character, a common sign, a family note, or custom text) and then practises it in one of two modes:

- **Tracing mode.** The text is shown as stroke-order animations at a size the user picks, down to about half an inch (≈1.3 cm), which is normal notebook handwriting size. The user lays a sheet of paper over the screen and traces it with a pen. This mode is the easy one to build and the one shown in ads.
- **Writing mode.** The user writes on the screen with a finger or a stylus (Apple Pencil or any other). Each stroke is checked against the reference stroke. Difficulty takes away help step by step: first the indented outlines, then the example character. Score builds up with repetition. A wrong stroke restarts the character.

Target devices: **iPad first** (portrait and landscape); iPhone is supported with the same layouts, compacted. **v1 ships on the iOS App Store only**, to test the waters. The codebase is React Native so Android tablets can follow without a rewrite: keep the Android build compiling, and avoid iOS-only APIs outside clearly isolated modules, but don't spend QA time on Android before v1.

---

## 2. Tech stack

| Concern | Choice |
|---|---|
| App | **React Native + Expo** (current SDK, New Architecture), **TypeScript** in strict mode. Use Expo development builds, not Expo Go, because Skia and the other native modules need them. Navigation: Expo Router. |
| Rendering | **`@shopify/react-native-skia`**. Stroke outlines are built with `Skia.Path.MakeFromSVGString(...)` straight from the stroke data. All character drawing, stroke animation, the indented look and the ink happen on a Skia `<Canvas>`. No GIFs at runtime (see §6.1). |
| Animation | **`react-native-reanimated`**. Shared values drive the stroke "draw-in" (path `end` / trim) so animation runs on the UI thread. |
| Drawing input | **`react-native-gesture-handler`** Pan gesture, with point capture done in Reanimated worklets on the UI thread and the live stroke drawn into Skia through shared values. Never send per-point updates through React state, because it will stutter. Read stylus pressure and pointer type from the gesture events where the installed versions expose them. If they don't, fall back to a fixed width and treat every touch alike. Document what you find. |
| Persistence | `expo-sqlite`: the bundled read-only `hanzi.sqlite` (copied from assets on first launch) plus a separate read-write `user.sqlite` for progress and saved custom texts. Settings go in `react-native-mmkv` (or `expo-sqlite/kv-store`). |
| Device APIs | `expo-brightness`, `expo-keep-awake`, `expo-screen-orientation`. **No haptics** (iPads have no haptic engine). |
| Bundled data | One read-only SQLite file (`hanzi.sqlite`) produced by the data pipeline |
| Data pipeline | Python 3 scripts in `/tools/data/`, run at build time and **not** shipped |
| Tests | **Jest** for pure TS logic (stroke matcher, scoring, text parsing, pinyin segmentation). **Maestro** flows for end-to-end runs on an iPad simulator (an Android emulator run is optional until Android is in scope). pytest for the pipeline. |
| Lint/format | ESLint + Prettier, `tsc --noEmit` in CI |

Architecture rule: keep all geometry, matching, scoring and text logic in plain TypeScript modules under `src/core/`, with no React or React Native imports, so they can be unit-tested in isolation. Screens and Skia components import from `core`; `core` never imports from them.

---

## 3. Data sources & pipeline (Milestone 0)

### 3.1 Sources
1. **Stroke data: `hanzi-writer-data`** (github.com/chanind/hanzi-writer-data, also on npm). This is the primary source.
   - It has one JSON file per character with `strokes` (SVG outline paths in stroke order), `medians` (point lists that trace the centre line of each stroke) and `radStrokes`. This is exactly the format Hanzi Writer itself consumes, so the animation and matching logic ported from Hanzi Writer (item 4) lines up with it directly.
   - **License:** the *data* is under the **Arphic Public License**, not MIT. It is derived from Make Me a Hanzi, which in turn comes from Arphic fonts. Only the Hanzi Writer JS library is MIT. The Arphic license permits free redistribution, including commercially. Ship `ARPHICPL.TXT` with the app, show it on an in-app "Acknowledgements" screen, and keep any modified copy of the data under the same license.
   - Coordinates are a 1024×1024 box with an inverted y-axis. Hanzi Writer's renderer applies the flip transform. Normalise once in the pipeline to a top-left origin with y pointing down, and write a test that checks this against a known character (for example 一 yī is a single left-to-right horizontal stroke).
   - Make Me a Hanzi's `dictionary.txt` is optional. Use it only if per-character definitions or decompositions are wanted beyond CEDICT, and include its own license notice if you do.
2. **OpenCC** (Apache 2.0) — phrase-aware simplified→traditional conversion for the traditional-characters switch (§4.1). Convert at build time in the pipeline, not at runtime.
3. **CC-CEDICT** (CC BY-SA 4.0) — gives word-level pinyin for multi-character text such as signs, notes and custom input. Single characters with more than one reading (e.g. 行 xíng/háng, 了 le/liǎo) need word context to get the right pinyin.
4. **HSK character lists.** The default is **HSK 3.0**: nine levels in three stages (1–3 elementary, 4–6 intermediate, 7–9 advanced). Its worldwide exam rollout starts 13 December 2026, so new learners will be studying against it. The standard includes a separate handwriting character list. Use that list for this app, because it is the set learners are expected to *write*, which is smaller than the recognition list. Add a setting to switch to legacy HSK 2.0 (levels 1–6). The agent must find a properly licensed machine-readable copy of each list, record the source and license in `/tools/data/SOURCES.md`, and **cross-check counts per level** against the official syllabus before shipping.
5. **Hanzi Writer** (MIT, JS). Its renderer targets the DOM/SVG, so it isn't used as a UI component in React Native. Its **stroke-matching and geometry code is plain JS**, though. First try importing those pure modules directly. If they pull in DOM dependencies, port them to TypeScript in `src/core/matching/`. Either way, keep the MIT notice.

### 3.2 Pipeline output: `hanzi.sqlite`
```
characters(char TEXT PK, pinyin TEXT, definition TEXT, radical TEXT, stroke_count INT)
strokes(char TEXT, idx INT, outline_path TEXT, median_json TEXT, PK(char, idx))
hsk(char TEXT, version TEXT /* '3.0' | '2.0' */, level INT, list TEXT /* 'handwriting' | 'recognition' */)
words(simplified TEXT, traditional TEXT, pinyin TEXT, gloss TEXT)   -- trimmed CEDICT
content_items(id TEXT PK, category TEXT /* 'sign' | 'note' */, subcategory TEXT,
              hanzi TEXT, hanzi_trad TEXT, pinyin TEXT, english TEXT, art_asset TEXT NULL, sort INT)
hsk_trad(char TEXT, trad TEXT)   -- traditional form of each HSK character (often identical)
```
- Pinyin is stored with tone marks (nǐ hǎo), not tone numbers.
- Characters that appear in HSK lists, signs or notes, in **either** script, but have **no stroke data in hanzi-writer-data** fail the pipeline build loudly. Don't skip them silently.
- Simplified→traditional is sometimes one-to-many (发 fā → 發 or 髮; 干 gān → 乾, 幹 or 干). Convert curated content phrase by phrase with OpenCC, then **hand-check** every curated item's traditional form; the pipeline writes the list to `tools/data/trad_review.md` for sign-off. For single HSK characters with more than one traditional form, keep all forms and show each as its own grid cell.

### 3.3 Acceptance (M0)
- `python tools/data/build.py` produces `hanzi.sqlite` deterministically.
- Tests check: the y-normalisation; per-level HSK counts match `SOURCES.md`; every content item's characters have stroke data; the pinyin for each curated item matches the hand-entered pinyin.

---

## 4. Trilingual labels (applies everywhere)

Every user-facing label in the app has three parts: **English**, **pinyin** and **characters**.

- Component: `TriLabel(en:, pinyin:, hanzi:)`. Default layout stacks characters (largest), then pinyin, then English (smallest). It also offers a compact single-line form: `出口 chūkǒu · Exit`.
- Settings let the user turn each line on or off, at least one must stay on. This lets advanced users hide the English and beginners hide nothing.
- UI strings live in `Labels.json`, with all three parts **hand-entered**. Pinyin for UI chrome is never generated at runtime.
- Content pinyin (signs, notes) is also hand-entered and verified against CEDICT by the pipeline. Custom text pinyin is generated at runtime from the `words` table using greedy longest-match segmentation, with a fallback to the single-character reading.
- Fonts: the system font for English and pinyin; the system CJK font for UI hanzi. Practice glyphs are always rendered from stroke data, never from a font.

Example UI labels:
| hanzi | pinyin | English |
|---|---|---|
| 描红 | miáohóng | Tracing |
| 书写 | shūxiě | Writing |
| 难度 | nándù | Difficulty |
| 大小 | dàxiǎo | Size |
| 得分 | défēn | Score |
| 重来 | chónglái | Start over |
| 自定义 | zìdìngyì | Custom |
| 常见标志 | chángjiàn biāozhì | Common signs |
| 便条 | biàntiáo | Notes |

---

### 4.1 Simplified / Traditional switch
- One setting, **简体 jiǎntǐ / 繁體 fántǐ** (Simplified / Traditional), also reachable as a small toggle in the Practice screen's settings sheet. Default: Simplified.
- It changes every hanzi shown: UI labels (`Labels.json` gets a `hanzi_trad` field, hand-entered), content items, HSK grids (via `hsk_trad`) and the practice glyphs. Pinyin and English don't change.
- Custom text is practised in whatever script the user typed. The switch doesn't convert it.
- HSK lists are defined in simplified, so the level picker shows a small note in Traditional mode: "HSK lists are based on simplified characters".
- Progress is stored per character form, so 爱 ài and 愛 ài count separately.

## 5. Screens & navigation

```
Home
 ├─ HSK → Level picker → Character grid → Practice
 ├─ Common signs → Sign grid → Practice
 ├─ Notes → (Family | Couple | Kids) tabs → Note list → Practice
 └─ Custom → Text input → Practice
Practice = [Tracing | Writing] segmented control
```

### 5.1 Home
- A 2×2 grid of large tiles on iPad (1 column on a compact iPhone). Each tile has an icon and a TriLabel.
- Tile icons:
  - **HSK**: drawn in code, not an image: the letters "HSK" in a bold rounded badge. No other imagery.
  - **Common signs**: generated art (see `ART_PROMPTS.md`) of a small cluster of comic-style signs with **blank** faces. The app overlays 出口 (chūkǒu) on the main sign.
  - **Notes**: generated art of a yellow sticky note, slightly rotated, with a curled corner and a small red heart, with a **blank** writing area. The app overlays **爱你 (ài nǐ)** (愛你 in Traditional mode).
  - **Custom**: generated art of a pencil over a text cursor.
- **Rule for all generated art: no text in the images.** Image generators get Chinese characters wrong, so every piece of art is made with blank text areas. The app draws hanzi on top from stroke data, which also makes the Simplified/Traditional switch work on art. Each art asset has a JSON sidecar giving the text box (x, y, width, height, rotation as fractions of the image) where the app places the hanzi.
- Until the real art arrives, the agent uses simple placeholder PNGs with the same file names and sidecars, listed in `assets/art/MANIFEST.md`.

### 5.2 HSK flow
- **Level picker**: tiles 1–9 (or 1–6 under HSK 2.0), grouped under the stage headers 初等 chūděng / 中等 zhōngděng / 高等 gāoděng. Each tile shows the character count and a progress ring (share of characters practised at least once).
- **Character grid**: adaptive grid (FlashList with a computed column count), with large cells on iPad. Each cell shows the character with its pinyin below it, plus a small star/medal for the best difficulty cleared. Long-press shows the definition. Sort by syllabus order or by stroke count. Tapping a cell opens Practice with that one character; the Practice screen has "next/previous" buttons to move through the grid.

### 5.3 Common signs
- A grid of comic-style sign cards. Each card shows the sign art, which contains the hanzi, plus a TriLabel underneath.
- Starter set (hand-entered, ~20):
  出口 chūkǒu Exit · 入口 rùkǒu Entrance · 安全出口 ānquán chūkǒu Emergency exit · 厕所 cèsuǒ Toilet · 男 nán Men · 女 nǚ Women · 推 tuī Push · 拉 lā Pull · 禁止吸烟 jìnzhǐ xīyān No smoking · 小心地滑 xiǎoxīn dì huá Caution: wet floor · 请勿拍照 qǐng wù pāizhào No photos · 危险 wēixiǎn Danger · 营业中 yíngyè zhōng Open · 停 tíng Stop · 地铁 dìtiě Subway · 售票处 shòupiàochù Ticket office · 请排队 qǐng páiduì Please queue · 闲人免进 xiánrén miǎn jìn Staff only · 小心台阶 xiǎoxīn táijiē Mind the step · 免费 miǎnfèi Free
- Card art: generated comic-style sign images with blank sign faces (prompts in `ART_PROMPTS.md`). The hanzi is overlaid from stroke data using the art's text-box sidecar, in white or black per the sidecar's `textColor`. Placeholders are used until the art is ready.

### 5.4 Notes
- Three tabs: **Family 家人 jiārén**, **Couple 情侣 qínglǚ**, **Kids 孩子 háizi**.
- **No birthday or holiday notes.** The pipeline rejects any item tagged `birthday` or `holiday`, and a unit test enforces this.
- Starter content (hand-entered):
  - Couple: 我爱你 wǒ ài nǐ — I love you · 想你了 xiǎng nǐ le — Missing you · 晚安 wǎn'ān — Good night · 路上小心 lùshang xiǎoxīn — Be careful on the way · 早点回家 zǎo diǎn huí jiā — Come home early · 你真好 nǐ zhēn hǎo — You're so good to me
  - Family: 辛苦了 xīnkǔ le — Thanks for all your hard work · 饭在冰箱里 fàn zài bīngxiāng lǐ — Food's in the fridge · 我为你骄傲 wǒ wèi nǐ jiāo'ào — I'm proud of you · 谢谢妈妈 xièxie māma — Thanks, Mom · 谢谢爸爸 xièxie bàba — Thanks, Dad · 一家人 yì jiā rén — One family
  - Kids: 加油 jiāyóu — You can do it · 你是最棒的 nǐ shì zuì bàng de — You're the best · 记得刷牙 jìde shuāyá — Remember to brush your teeth · 好好学习 hǎohǎo xuéxí — Study hard · 今天开心吗 jīntiān kāixīn ma — Did you have a happy day? · 爱你哦 ài nǐ o — Love you!
- Each note row shows the TriLabel with a small sticky-note background in the tab's colour.

### 5.5 Custom
- A multi-line `TextInput` (`multiline`) that grows to fit its content (min 1 line, max ~8, then scrolls). It supports typing (including the system Chinese IME) and paste.
- A live preview below the editor shows each character with its pinyin. Characters **without stroke data** (Latin letters, emoji, rare hanzi) are greyed out with a tooltip such as "Can't practise this one". Punctuation (，。！？) is kept for display but skipped during practice.
- A "Practise" button is enabled when at least one practisable character is present.
- The last 20 custom texts are saved for reuse (swipe to delete).

---

## 6. Practice screen

Shared chrome: back button, the source TriLabel (e.g. the note's English), a **Tracing | Writing** segmented control, and a settings button. Multi-character content is treated as a *sequence* of characters. Line breaks from custom text are kept.

### 6.1 Tracing mode (build first — this is the ad shot)
- **Rendering:** each character is drawn from its stroke paths on a square cell with a faint 米字格 (mǐzìgé) guide grid (the grid is toggleable). **Do not ship GIFs.** Native vector animation stays sharp at every scale, which matters because the user can change the scale and because paper diffuses a blurry edge. Animation: each stroke is "drawn in" along its median using a clip mask that grows over time, the same technique Hanzi Writer uses, with a short pause between strokes. After the last stroke the character holds for a moment and then loops.
- **Playback options:** animate all characters at the same time, or one after another; or a static display (all strokes drawn, with optional small stroke-order numbers). Static is the most useful setting while actually tracing on paper.
- **Scale control at the top:** just − / + buttons and a slider; bigger or smaller, with **no size readout, units or measurement**. Cell size runs from a minimum of **72 layout units** (points on iOS, dp on Android, which comes out at roughly half an inch on typical tablets) up to the full screen width. The default is about twice the minimum. Text wraps to more lines as it grows. Swipe or page through the text when it doesn't fit. Remember the last size used.
- **Small-size legibility through paper:** the paper diffuses the screen's light, so at small sizes the glowing strokes bleed into each other. Below about twice the minimum size, Paper mode automatically (a) draws strokes as solid pure-white fills with no anti-aliased grey edges or gradient, and optionally thins them slightly (a stroke-weight setting) to offset the glow spreading; (b) increases the gap between characters slightly so neighbours don't merge; (c) hides the 米字格 (mǐzìgé) grid and the stroke-order numbers. Add a **contrast check** to M2's acceptance: trace a 10-character note at the minimum size through ordinary 75–80 gsm printer paper and a typical notebook page on two iPads (a base model and a Pro if possible) at full brightness. Run it in both colour schemes (white-on-black and the inverted option) and in a dim and a bright room. If the strokes can't be followed, raise the minimum size and record the result, including which scheme won.
- **Paper mode** (key feature): one button that
  - switches to a **pure black background with bright white strokes**. The screen is the light source, so only the strokes shine through the paper and everything else stays dark. The guide grid, if shown, is a very dim grey. Keep an "Invert (dark strokes on white)" option in settings for anyone who finds it easier;
  - sets screen brightness to maximum and restores it on exit;
  - disables the idle timer;
  - **locks touch input**, because paper and a pen pressing on the screen cause stray touches. Unlock with a long-press on a corner handle, or a two-finger triple-tap. Show the unlock hint briefly when the mode starts;
  - hides all chrome except the tiny unlock handle.
- **Ad capture helper (debug builds only):** a hidden menu that records a clean screen-capture of one item animating in paper mode and exports it as MP4 and GIF. This is the only place GIFs are produced.

### 6.2 Writing mode
**Canvas:** one character at a time on a large square Skia cell centred in the screen. A strip along the top shows the whole sequence with the current character highlighted.

**The "indentation" look:** each stroke outline is drawn as a slight recess, a fill a few percent darker than the paper with an inner shadow along the top-left edge, so it looks pressed into the page. When the user draws a matching stroke, it fills with ink: the user's freehand path is animated quickly into the reference stroke outline, filled black, with a brief brush-like ease.

**Difficulty levels** (the user picks one; the highest level cleared is recorded per character):
| Level | Indentations | Example character | Hints |
|---|---|---|---|
| 1 入门 rùmén | Shown | Shown alongside | Next stroke pulses; start point dot |
| 2 练习 liànxí | Shown | Shown alongside | None |
| 3 熟练 shúliàn | Hidden | Shown alongside (small) | None |
| 4 默写 mòxiě | Hidden | Hidden — only the pinyin + English are shown | None |

On level 4 a "peek" button shows the character for 1 s but sets the score multiplier to zero for that attempt.

**Stroke matching** (`src/core/matching/strokeMatcher.ts`, pure TypeScript, fully unit-tested with Jest). Port the approach of Hanzi Writer's matcher:
1. Normalise the user's points into the 1024 box. Resample both the user stroke and the reference median to N evenly spaced points.
2. Check, each against a threshold scaled by a leniency factor:
   - start point near the median's start **and** end point near its end (this catches strokes drawn in the wrong direction);
   - mean distance from the user's points to the median;
   - overall direction (cosine similarity of the start→end vectors, plus the per-segment average);
   - length ratio;
   - a shape check (Fréchet distance after aligning start points).
3. Strokes are matched **in order only**. A stroke that matches a *different* stroke in the character counts as a wrong stroke, with the reason "wrong order".
4. Leniency gets slightly stricter at higher difficulty levels. All thresholds live in one `MatcherConfig` so they can be tuned.
5. Build a test corpus of recorded real strokes (correct, reversed, wrong order, sloppy-but-acceptable) for ~30 characters, stored as JSON fixtures. Tests assert the expected accept/reject result for each.

**Wrong stroke:** the user's stroke flashes red and fades, and the **character resets** with all of its ink cleared. A small message gives the reason ("wrong direction", "wrong order", "too far off"). The streak resets. Keep a `MatcherConfig.restartOnMistake` flag (default `true`, per spec) in case a softer beginner variant is wanted later.

**Input details:**
- Finger and stylus both work. When a stylus touch is detected (pointer type from the gesture event), finger touches on the canvas are ignored for the rest of the session (palm rejection), and the setting can be overridden. If stylus detection turns out to be unavailable on a platform, provide a manual "Stylus only" toggle instead.
- Ink width follows stylus pressure if available. With a finger the width is fixed.
- Keep all point capture and live-stroke drawing on the UI thread (worklets + shared values). Hand off to the JS thread only once per finished stroke, to run the matcher. Target 120 Hz on ProMotion iPads, and check the base model iPad, not only Pro models.

**Scoring** (`ScoreEngine`, unit-tested):
- A correctly completed character earns a base of 10 × difficulty multiplier (L1 ×1, L2 ×1.5, L3 ×2.5, L4 ×4).
- Streak bonus: +10% for each consecutive clean character, capped at +100%.
- No points for a character that needed a peek.
- The score counter animates up and shows the TriLabel 得分 défēn / Score. Results are stored per session, and per character: times completed, best level, last practised.
- Repetition loop: after a character is completed, the canvas clears and the same character repeats until the user taps "Next" (or after an optional auto-advance count of 1/3/5/10 set in settings).

---

## 7. Accessibility & polish
- Respect the system font scale for the English and pinyin labels (`allowFontScaling`, with sensible `maxFontSizeMultiplier` values). Screen readers (VoiceOver / TalkBack) should read hanzi labels in Mandarin: use `accessibilityLanguage="zh-Hans"` on iOS, and check what TalkBack does with it. If needed, add the pinyin to the accessibility label as a fallback.
- Respect the system reduce-motion setting (`AccessibilityInfo.isReduceMotionEnabled` / Reanimated's `useReducedMotion`): in Tracing, default to static display instead of animation.
- Dark mode for the app chrome. Paper mode always uses its own scheme (white strokes on black by default) whatever the system theme is.
- No haptics. Feedback is visual: the ink fill on a correct stroke, a red flash on a wrong one, and a short success animation when a character is completed. Optional soft sound effects (off by default).

---

## 8. Milestones

| # | Milestone | Done when |
|---|---|---|
| M0 | Data pipeline | §3.3 passes; `hanzi.sqlite` is bundled |
| M1 | Expo project setup (iOS dev build; Android must still compile), app shell, TriLabel, Simplified/Traditional switch, Home, all four selectors with placeholder art | Launches on iPad and iPhone simulators; every content item can be reached in both scripts and opens a stub Practice screen; a Maestro flow walks each path on an iPad simulator |
| M2 | Tracing mode + scale control + Paper mode | Any item animates smoothly on iPad; the − / + / slider controls resize smoothly from the minimum to full width; the touch lock works; brightness is restored on exit, including when the app is backgrounded |
| M3 | Writing canvas + stroke matcher (L1 only) | The Jest fixture corpus passes; a manual check on 20 HSK1 characters (simplified and traditional) feels fair with Apple Pencil and finger on iPad; no dropped frames while drawing |
| M4 | Difficulty levels 2–4, ScoreEngine, persistence, progress rings | Unit tests pass; progress survives relaunch |
| M5 | Custom input edge cases, accessibility, Acknowledgements screen, ad capture helper, final art swapped in, App Store release prep (§9) | Checklist in §7 is met; all license notices appear in the app; a TestFlight build is approved |

---

## 9. Release & business decisions (settled)
1. **Price:** a plain paid app at **$4.99** (the App Store's $4.99 tier). No in-app purchases, subscriptions, ads, accounts or analytics SDKs. Everything is unlocked. Don't add any purchase code.
2. **Platform:** iOS App Store first (iPad-focused, iPhone supported). Android comes later from the same codebase.
3. **Traditional characters:** in v1, as a single switch (§4.1).
4. **Art:** generated with ChatGPT from the prompts in `ART_PROMPTS.md`; no text in any image (§5.1).
5. **Haptics:** none.
6. **App Store prep (M5):** iPad screenshots in both modes (Tracing in Paper mode and Writing mid-score), a privacy label of "Data Not Collected" (true as long as no analytics are added), and the App Store category Education. The ad capture helper (§6.1) produces the preview video.
7. **Still open:** the HSK 3.0 list source (confirm in M0).

---

## 10. Out of scope for v1
- Handwriting recognition of free-form text (we only check strokes against a known target).
- Accounts, sync, social features.
- Audio pronunciation (a candidate for v1.1: system TTS with a zh-CN voice).
- Birthday or holiday notes (excluded by request).
