# Brand — אל בורות המים (v5)

## The mark: "המוצ׳ילה שהשביל בתוכה"
A leather hiking pack whose front pocket is a window onto a trail climbing to the sun. It is the passport you carry, with every trail you've walked packed inside it. The pack is also the app's reward unit (מוצ׳ילות), so the logo, the reward and the counter are a single object.

![mark](brand/pack-mark.png) ![app icon](brand/app-icon.png)

- `LogoMark` / `Backpack` (`src/components/brand.tsx`) are one illustration: a body with a three-stop gradient, a stitched lid, buckles, sky side pockets, and the pocket window with hills, sun and a dotted trail.
- Splash (`src/components/Splash.tsx`, about 1.5 s): the pack drops and squashes onto the ground, the lid bounces, the sun rises in the pocket, the trail draws itself up to it, then the name and the line "דרכון הטיולים של ישראל".
- Icons: `scripts/icons.mjs` puts the same pack on a תכלת tile (regular, maskable, Apple touch, favicon).
- Type: Rubik (Hebrew + Latin), 400–700.

## Palette — "תכלת וחום"
| Role | Hex | Used for |
|---|---|---|
| תכלת (sky) | #B2D2DE / soft #DCEBF1 | brand tile, glass washes, summary cards, the selected tab bubble |
| Water | #3F8CAB | completed routes on the map and in lists ("walked") |
| Clay | #A65F35 | routes still to walk, the single accent |
| Pack brown | #8A5636 | the mark, route outlines |
| Espresso | #2E241D | primary buttons, text |
| Cream | #F7F3EE | background (sand #EFE8DE, linen #E6D5BF) |

The real Israeli trail-marking colours (red/blue/green/black stripes) are never recoloured. They are data, not brand.

## Surfaces
- **Glass**: `.glass` (search, counter, floating tab bar, buttons on photos) and `.glass-sheet` (the map sheet, washed with תכלת and linen like the new Apple Maps sheet).
- **Cards**: white, radius 24, soft two-layer shadow (`.card`).
- **Photos first**: trail cards and the trail page lead with the photo. Without one, the route's own outline is drawn on a sky tile.
