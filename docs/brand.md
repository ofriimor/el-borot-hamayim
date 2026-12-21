# Brand — אל בורות המים (v6)

## The logo
A red hiking pack with a rolled green sleeping mat, cream straps and a water bottle in its side pocket, outlined in navy, on a light-sky tile. Chosen by the product owner.

![logo](brand/logo-original.png)

- **Static use** (icons, counters, passport): the original artwork with its background removed, `public/brand/pack-{64,128,256,512}.png`, rendered by `LogoMark` and `Backpack` in `src/components/brand.tsx`. App icons are in `public/icons/` (the pack on the sky colour; the maskable icon has a safe margin).
- **Launch animation** (`src/components/Splash.tsx`, about 1.9 s): a vector redraw of the logo, split into layers. The pack drops and squashes onto its shadow, the mat rolls in on top, the bottle drops into the mesh pocket, the straps buckle shut with a small "click", and then the original artwork fades in with the name. The animation is skipped when the system asks for reduced motion.
- Type: Rubik.

## Palette (taken from the logo)
| Role | Hex | Used for |
|---|---|---|
| Pack red | #DF4E53 | primary buttons, routes still to walk, the accent |
| Mat green | #7F915D | walked routes and segments, "done" |
| Strap cream | #FEEAC9 | warm surfaces |
| Sky | #B3E3FD / soft #E4F4FE / app background #EAF6FE | the app background, tiles, the selected tab |
| Outline navy | #0B2230 | text, dark chips |
| Bottle cap | #B88157 | minor accent |

The real Israeli trail-marking colours are data and are never recoloured.
