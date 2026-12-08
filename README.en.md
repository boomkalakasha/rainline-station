# Rainline Station · Lend a Paw

[简体中文](README.md) · English

The last cable car is about to leave. Get Goldie, Bailey, Boss and their recording chip across three rain-soaked station platforms. Goldie’s swipe can knock a teammate off the platform or send a braced teammate flying across a gap. One player controls all three cats. The game interface is in Simplified Chinese.

**[Download game ZIP](https://github.com/boomkalakasha/rainline-station/archive/refs/heads/main.zip)** · [Controls](#controls) · [Development and hosting](#development-and-hosting)

![Cover art featuring Goldie, Bailey and Boss on a rainy night at the station](assets/cover.jpg)

## Play

1. Download the ZIP above and extract it. Find `index.html` inside.
2. Double-click the file and open it in desktop Chrome or Edge. All art, audio and levels are inside the HTML, so you can play offline.
3. Click **开始行动** (start), then **进入站台** (enter the platform). For your first crossing, press **3** to select Boss, who starts facing Goldie. Press **K** to brace, **1** to switch to Goldie, then **J** to swipe. Boss lands on the brass plate across the gap and lowers the bridge for the crew.

Send the ZIP download link to a friend to share the game. Each player gets their own single-player run.

## Controls

| Action | Keyboard |
| --- | --- |
| Move, turn or jump | Left / Right or A / D to move, Space to jump |
| Dash | Shift |
| Switch cats | 1 for Goldie, 2 for Bailey, 3 for Boss |
| Attack | J. Hold to charge Goldie’s swipe. Bailey slides and Boss sends a sound wave in both directions |
| Brace for a teammate’s hit | Stand facing the attacker and tap K. Tap again to cancel |
| Tell teammates to wait, follow or brace in either direction | Hold Tab to give orders. Release to resume |
| Use a lever, transfer the chip or board | E. Hold beside a fallen teammate to revive them |
| Pause, see hints or retry a room | Esc |

Touch controls work in landscape. Tap a portrait to switch cats, or hold it to give orders. If you miss the first car, you can catch the next one. All three cats and the chip must reach the exit together.

## Saves

The game saves the current room entrance and ticket records in your browser. Choose **继续行动** (continue) to resume. Before moving the file or changing devices or browsers, open **设置与存档** (settings and saves), choose **导出存档** (export save), and import the JSON at the new location with **导入存档**. You can also export before closing the page if your browser restricts local storage.

## Development and hosting

Playing requires only a browser. To make changes, use Node.js 20 or newer in the repository root.

```sh
npm run build
npm test
npm start
```

The build bundles `src/` and the cover into `index.html` and updates the offline cache version in `sw.js`. The tests exercise character interactions, room mechanics and saved games. Both commands use Node.js built-ins. After `npm start`, open the [local game](http://127.0.0.1:18741/).

To exercise the browser controls, complete the three-room campaign and test offline reloads, install Playwright and Chromium in your development copy, then run the browser suite.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:browser
```

To host a copy, serve `index.html` and `sw.js` from the same static directory. Open the game over HTTPS once and let the browser cache it to enable offline reloads.

## License

The game code and cover art are under the [MIT License](LICENSE).
