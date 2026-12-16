# Meadowlight

A cosy, pressure-free farming and village life game that runs in the browser. No combat, no timers, nothing ever wilts, and the journal always shows what to do next.

![Meadowlight prototype](docs/screenshot.png)

## Installing it on Windows (easiest)

Every time the game is updated, GitHub builds a Windows version automatically.

1. On GitHub, open the **Actions** tab and click the latest green **Windows app** run.
2. Scroll to **Artifacts** and download **Meadowlight-Windows**. Unzip it.
3. Double-click **Meadowlight-…-Setup.exe** to install it (it adds a desktop shortcut), or run the **portable** .exe directly without installing.
4. Windows may show "Windows protected your PC" because the app isn't signed by a big company. Click **More info**, then **Run anyway**.

Press F11 in the game window for full screen. Saves live on the computer and are kept when you install an update.

## Running it from the source code (for tinkering)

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
| Walk | WASD or arrow keys | |
| Use what is in front of her | E or Space | Click it (when close enough) |
| Pick a tool | 1 hoe, 2 watering can, 3 and up seed bags (this season's first); Q or Tab to cycle | Click the tool bar, or the mouse wheel |
| Till, plant, water | Hoe, then seeds, then watering can | Hold and drag to work a whole row |
| Harvest | Use a ripe crop with anything in hand | Click it |
| Go inside or outside | Walk into a door | |
| Ship crops | Use the wooden chest by the house | Click the chest |
| Buy seeds | Talk to Rosa in the village shop | Click the counter |
| End the day | Use your bed at home | Click the bed |
| Menu (save, load, title screen) | Esc | Menu button, top left |
| Music on or off | M | |

The game starts on a title screen with **Continue**, **New game** and **Load game**. There are three save slots. The farm also saves itself as you play and every night.

Add `?welcome` to the address to see the "welcome back" letter when loading a save.

## For developers

- `npm run dev`: local development server with hot reload
- `npm test`: unit tests for the farming, journal and save logic
- `npm run build`: type check and production build into `dist/`

Built with [Phaser 4](https://phaser.io), TypeScript and Vite. Art and music are free, openly licensed works from the Liberated Pixel Cup community and OpenGameArt. See [CREDITS.md](CREDITS.md) for every author and licence. Game assets live in `public/assets/`.
