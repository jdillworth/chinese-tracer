# Art manifest

All art has **no text in the image**. The app draws hanzi from stroke data into each image's text box,
given in the JSON sidecar beside it as fractions of the image (`x`, `y`, `width`, `height`), a `rotation`
in degrees and a `textColor`. A sidecar with a zero-size box gets no text.

The current files are placeholders drawn by `tools/art/make_placeholders.py`. Replace each PNG with the
final art (same file name, square, transparent background) and update its sidecar's box to match.

| File | Used for | Text drawn on it |
|---|---|---|
| home-signs.png | Home tile: Common signs | 出口 on the main sign |
| home-notes.png | Home tile: Notes | 爱你 (愛你 in Traditional) |
| home-custom.png | Home tile: Custom | none |
| sign-green.png | Exit, entrance, subway and other green signs | the sign's hanzi |
| sign-blue.png | Blue information signs | the sign's hanzi |
| sign-white.png | White signs | the sign's hanzi |
| sign-red.png | Prohibition and danger signs | the sign's hanzi |
| sign-yellow.png | Caution signs | the sign's hanzi |

The HSK tile is drawn in code (a bold rounded "HSK" badge) and has no art.
