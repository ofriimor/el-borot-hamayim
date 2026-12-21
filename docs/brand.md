# Brand

## Logo
A red hiking pack with a rolled green mat, cream straps and a water bottle, outlined in navy. The files in use are `public/brand/pack-{64,128,256,512}.png` (rendered by `LogoMark` and `Backpack` in `src/components/brand.tsx`) and the app icons in `public/icons/`. Originals: `docs/brand/`.

## Typeface: אל בורות המים
The whole app, the launch screen and the share images are set in one Hebrew typeface.

- Redrawn from a sample of a typeface that is still in development, for use in this app with its designer's permission.
- **ExtraBold (800)** follows the sample. **SemiBold (600)**, **Regular (400)** and most punctuation were not in the sample; they are derived from the same drawing, with the letters that close up when thinned (א מ צ ץ) redrawn for the light weight.
- **Digits** come from Montserrat (SIL Open Font License, `public/fonts/OFL-Montserrat.txt`), sized to match. They live in separate files, `numbers-{400,600,800}.woff2`, made by `scripts/font/figures.py`.
- Source: `scripts/font/letters.json` (outlines, spacing, kerning) and `scripts/font/build.py`, which writes `public/fonts/borot-{400,600,800}.woff2` (5–6 KB each).
- To switch to the designer's own files, replace those three `.woff2` files under the same names. Nothing else changes.
- Latin text falls back to Rubik.

## Palette
| Token | Hex | Used for |
|---|---|---|
| `red` | #D34C5B | the main action on a screen, routes still to walk, backpacks |
| `slate` | #253C40 | text, dark tiles, secondary actions |
| `sky` | #C6E3F1 | the app background |
| `cream` | #F4F0E6 | cards and fields |
| `olive` / `olive-ink` | #7E906A / #56663F | `olive` is the only green fill: walked routes, "done", invitations. `olive-ink` is the same green for small text |
| brown | #B88157 | minor accent |

Israeli trail-marking colours are data and are never recoloured.

## Motion
- **Launch** (`Splash.tsx`, about 3 s, once per session, tap to skip): the pack and the name stand on the sky, water rises through the letters and lifts the pack, then the pool slides away. Transforms only.
- **Opening a trail** (`src/lib/openTrail.ts`): the card's photo grows into the page (View Transitions; browsers without support navigate normally). Photos are decoded before the move starts, so no frame is blank.
- **The map** stays alive behind the other tabs (`MapScreen.tsx`), so returning to it is instant.
- All motion is off when the system asks for reduced motion.
