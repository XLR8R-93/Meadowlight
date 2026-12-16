# Meadowlight

A gift game Mark is building for his wife. Mark has no coding experience, so Claude does all coding and explains results in plain language.

## Design rules (from her taste; do not break without asking Mark)
- No combat, no monsters, no creature catching, no fail states, no timers or deadlines. Crops never wilt.
- The day only ends when she chooses to sleep.
- The journal must always suggest 1 to 3 next steps; a welcome-back letter recaps after a break.
- Keep chores low-tedium (one context action button, drag to work rows).
- Dialogue short: 1 to 3 lines per chat.
- Player is a woman; marriage candidates are men. Cosy married life, no children yet, but keep saves/events open to add children later.
- Apollo, a German Shepherd, is her pet and follows her.
- Original game: never copy names, characters, art, music or maps from existing games.
- Art: 16x16 pixel art. Current art is placeholder, drawn in `src/art/`.

## Code layout
- `src/systems/` and `src/state/`: pure game logic with no Phaser imports. Unit-test it in `tests/`.
- `src/scenes/FarmScene.ts`: world, movement, interaction. `src/scenes/UIScene.ts`: HUD, journal, toasts, dialogs.
- Saves live in localStorage under `SAVE_KEY`; bump the version and migrate in `load()` when the shape changes.

## Checks
`npm test` and `npm run build` must pass before pushing.
