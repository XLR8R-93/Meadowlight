# Meadowlight

A gift game Mark is building for his wife. Mark has no coding experience, so Claude does all coding and explains results in plain language.

## Design rules (from her taste; do not break without asking Mark)
- No combat, no monsters, no creature catching, no fail states, no timers or deadlines. Crops never wilt.
- The day only ends when she chooses to sleep.
- The journal must always suggest 1 to 3 next steps; a welcome-back letter recaps after a break.
- Keep chores low-tedium (one context action button, drag to work rows).
- Dialogue short: 1 to 3 lines per chat.
- Player is a woman; marriage candidates are men. Cosy married life. Mark asked (2026-12-17) for children: up to two, offered (never pushed) a week after the wedding.
- The suitor is called Mark (renamed from Bram at Mark's request; old saves are migrated).
- Her cottage and garden can be decorated (furniture, wallpaper, floors, garden decor) from the workbenches in the cottage and the garden, not from a menu. Never let placed furniture block the door or kept-clear spots.
- Apollo, a German Shepherd, is her pet. He stays at home (Mark's rule) and potters about: naps by the fire, watches from the window, greets her at the door.
- Original game: never copy names, characters, art, music or maps from existing games.
- Art: 32x32 Liberated Pixel Cup (LPC) style pixel art from free, openly licensed packs in `public/assets/`. Free assets only, never paid. Credit every asset in `CREDITS.md` (and `public/credits.txt`).
- Mood: magical forests and villages, cosy on a cold rainy day. Warm lamp and window glows, fireflies, soft rain, gentle music.

## Code layout
- `src/systems/` and `src/state/`: pure game logic with no Phaser imports. Unit-test it in `tests/`.
- `src/world/`: map data (outdoors, interiors). `src/scenes/WorldScene.ts`: any map, movement, doors, interaction, atmosphere. `src/scenes/UIScene.ts`: HUD, journal, toasts, dialogs.
- Saves live in localStorage under `SAVE_KEY`; bump the version and migrate in `load()` when the shape changes.

## Checks
`npm test` and `npm run build` must pass before pushing.
