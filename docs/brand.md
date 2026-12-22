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
- **Launch** (`Splash.tsx`, 2.9 s, once per session, tap to skip): like the title of a film. The pack stands by the trail on a spring morning in the Golan, over Nahal Samakh and the Kinneret, and the sun reaches it; the name stands in the open sky. The hills are the real terrain; the pack is the logo built in 3D, with the same parts and colours. Rendered with Blender by `scripts/opening/render.sh` as two stills (before the sun, with it); only opacity and transforms move. The pack is the point of the picture: nothing competes with it.
- **Achievements** (`Badge.tsx`): a small window onto the trail for each, in the hand of the pack: dark outline, flat colour. Not earned yet: a sketch, with the colour rising in it like water. Harder ones are later in the day, morning to starry night.
- **Stamps** (`Stamp.tsx`, `lib/stamps.ts`): every route walked is a stamp in the passport, with its own line, date, and the ink and frame of its region. Worked out from the journal, nothing is stored. The worn spots touch only the frame and the line, never the words. Saving a hike stamps the page.
- **Opening a trail** (`src/lib/openTrail.ts`): the card's photo grows into the page (View Transitions; browsers without support navigate normally). Photos are decoded before the move starts, so no frame is blank.
- **The map** stays alive behind the other tabs (`MapScreen.tsx`), so returning to it is instant.
- All motion is off when the system asks for reduced motion.
