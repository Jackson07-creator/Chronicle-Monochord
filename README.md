# Chronicle Monochord

**Chronicle Monochord** is a 2D browser puzzle game about restoring ancient musical frequencies by positioning a movable bridge at precise ratios.

## Features

- Two missions with different stage counts and difficulty.
- A monochord instrument rendered with the HTML Canvas API.
- A target marker and live ratio display to guide each puzzle.
- A rotating gravity indicator that changes after every five bridge actions.
- Live stage progress and visual warnings for low remaining time or integrity.
- Moving ink hazards in the second mission.
- Countdown timer, integrity meter, and stage rewards.
- Synthesized sound effects and a quiet ambient audio layer using the Web Audio API.
- An in-game sound toggle, also available from the pause screen.
- Keyboard, mouse, and touch input.
- Responsive layout and reduced-motion support.

## Play

Open `index.html` in a modern browser. For local development, you can also open the project folder in Visual Studio Code and launch `index.html` with the Live Server extension.

No package installation or external game assets are required.

## Controls

| Input | Action |
| --- | --- |
| A or Left Arrow | Move bridge left |
| D or Right Arrow | Move bridge right |
| W or Up Arrow | Move bridge right |
| S or Down Arrow | Move bridge left |
| Mouse / touch | Drag or tap to position the bridge |
| Sound toggle | Turn game audio on or off |\n| Escape | Pause the game |

The bridge moves along a single horizontal track, so W/A and S/D are mapped to the same two directions rather than controlling a separate character.

## Objective and rules

1. Select a mission from the main menu.
2. Read the target ratio shown above the instrument.
3. Move the golden bridge toward the green target marker.
4. Reach the target tolerance to complete the current stage.
5. Complete every stage before the timer or integrity meter runs out.

The first mission contains three stages. The final mission contains four stages and introduces moving ink hazards. Completing a stage adds time and restores a small amount of integrity.

The gravity label cycles through four directions after each fifth bridge action. In this version, gravity is a visual game-state indicator and does not rotate the bridge's movement axis.

## Project files

- `index.html` — game screens, mission selection, HUD, and controls.
- `style.css` — layout, typography, responsive rules, and accessibility styles.
- `game.js` — canvas rendering, puzzle logic, input, audio, hazards, and game state.
- `favicon.svg` — custom monochord icon displayed in the browser tab.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- HTML Canvas 2D API
- Web Audio API

## Development notes

The game is intentionally dependency-free. Keep gameplay changes in `game.js`, presentation changes in `style.css`, and screen/content changes in `index.html`.

When contributing, test both missions, keyboard input, pointer dragging, pause/resume, restart, and the final result screen in a current desktop browser.

---

* A world written in sound. *