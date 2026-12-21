# Party Board Hub

A local multiplayer tabletop game combining Party Mode, Snakes & Ladders and Ludo Party. Supports 2–4 human or CPU players. Built with React, Vite and Three.js.

## Run locally
```sh
npm ci
npm run dev -- --host 0.0.0.0
```

For mobile testing, connect the phone to the same network as the Mac and open the Network URL printed by Vite. Use landscape orientation for the board. The browser's own security and WebGL implementation still apply.

## Build and deploy
```sh
npm run build
npm run preview
```
The `dist` directory is the static build, including the Surge SPA fallback. Use a separate preview domain to compare a branch without overwriting the main deployment.

### iPhone / iPad
Open the deployed HTTPS game in Safari, then use Share → Add to Home Screen. The manifested standalone experience can hide Safari's address and tab bars. On browsers with the Fullscreen API, the in-game fullscreen control requests native fullscreen; otherwise it expands the game inside the available browser viewport. The operating system controls browser chrome and orientation. There is no offline service worker in this milestone.

## M8.0 • Boardwalk

The lobby opens on the three modes. In Party Mode, select Boards, Players or Rules and use Start match. Quick start uses the configured seat order. Roll for order randomises the order through a dice ceremony. Pro Rules keeps its item draft in both flows. The five-turn option uses the last two rounds for late-game shop items and same-space duels.

Choose Map on a human turn to see the current route to a star. The map checks tide, surge and the lift fare. It cannot predict a rival, a new star or future purchases. On Mac use C for camera, Space for dice, and Escape to dismiss the map or item bag. The arcade offers solo practice against CPUs. Ring Rush and Snap Shore also work with local pass-and-play in a match.

Run `npm run portable` to write a standalone desktop file at `dist/PartyBoardHub-M8.0.html`. Run `npm run build` separately for the normal split web deployment. Building the web deployment clears dist first. The portable build includes the game assets and licences. It still needs a WebGL 2 capable browser for the boards.

See [Design and handoff](M8-HANDOFF.md) for the gameplay rationale, sources and test boundaries.

## Architecture
- `src/App.jsx` — screen lifecycle, lazy game imports, recoverable error boundary.
- `src/components/MainMenu.jsx`, `PartyMenu.css` — launcher, match configuration and responsive lobby styling.
- `src/components/FullscreenButton.jsx`, `MobileBoard.css` — fullscreen and compact mobile HUD.
- `src/modes/` — each mode's game and 3D board, including individual party board definitions.
- `src/minigames/` — minigame components and registry.
- `src/config/`, `src/engine/` — economy, themes, space configuration, CPU and audio.

## Validation
```sh
npm run build
npm run lint
npm test
```

Optional repeatable browser smoke test:
```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
# run npm run dev in a separate terminal
PBH_URL=http://127.0.0.1:5173/ python scripts/smoke-mobile.py
```
To skip the graphics startup tests on a machine without a working software WebGL renderer, set `PBH_SKIP_WEBGL=1`. To use an available Chromium executable, set `PBH_CHROMIUM`. To save screenshots, set `PBH_SCREENSHOTS` to an output directory. The suite covers mobile portrait/landscape and desktop menus, configuration persistence, WebGL failure recovery, and fullscreen continuity into all three game modes. Real iOS Safari, hardware frame rate, long matches and balance still require physical playtesting.
