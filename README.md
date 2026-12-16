# Meadowlight

A cosy, pressure-free farming and village life game that runs in the browser. No combat, no timers, nothing ever wilts, and the journal always shows what to do next.

![Meadowlight prototype](docs/screenshot.png)

## Playing it on Windows

You only need to do steps 1 and 2 once.

1. Install **Node.js** (the "LTS" version) from <https://nodejs.org>. Click through the installer with the default options.
2. Download this project: on GitHub, click **Code → Download ZIP**, then unzip it somewhere such as your Documents folder.
3. Open the unzipped folder, click the address bar at the top of the window, type `cmd` and press Enter. A black command window opens in that folder.
4. Type `npm install` and press Enter. Wait for it to finish (only needed the first time, or after an update).
5. Type `npm run dev` and press Enter. It prints a link such as `http://localhost:5173`. Hold Ctrl and click it to open the game in your browser.

To stop the game, close the command window. Progress is saved in the browser automatically.

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Walk | Arrow keys or WASD | Click where you want to go |
| Use (till, plant, water, harvest, pet Apollo) | E or Space on the tile in front of you | Click a nearby tile |
| Work a whole row | | Hold the button and drag |
| Pick seeds | 1, 2, 3 | Click the seed bar |
| Go inside or outside | Walk into a door | Click the door |
| Ship crops | Use the wooden chest by the house | Click the chest |
| Buy seeds | Talk to Rosa in the village shop (east along the road) | Click the counter |
| End the day and save | Use your bed at home | Click the bed |
| Music on or off | M | |
| Credits | C | |

Add `?welcome` to the address to see the "welcome back" letter at any time. To start over, clear the site's data in your browser settings.

## For developers

- `npm run dev`: local development server with hot reload
- `npm test`: unit tests for the farming, journal and save logic
- `npm run build`: type check and production build into `dist/`

Built with [Phaser 4](https://phaser.io), TypeScript and Vite. Art and music are free, openly licensed works from the Liberated Pixel Cup community and OpenGameArt. See [CREDITS.md](CREDITS.md) for every author and licence. Game assets live in `public/assets/`.
