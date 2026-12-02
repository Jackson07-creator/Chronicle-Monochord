# Contributing

Thanks for taking an interest in Chronicle Monochord.

## Project approach

The game is built with plain HTML, CSS, and JavaScript. It does not require a build step or third-party runtime packages.

- Update `index.html` for screen structure and accessible labels.
- Update `style.css` for visual presentation and responsive behavior.
- Update `game.js` for gameplay, rendering, input, audio, and state management.
- Update `README.md` when player-facing behavior or setup instructions change.
- Add a short entry to `CHANGELOG.md` for notable changes.

## Before submitting a change

1. Open the game in a current desktop browser.
2. Start Mission 1 and complete all three stages.
3. Start Mission 2 and verify that ink hazards appear and affect integrity.
4. Test A/D, W/S, arrow keys, and pointer dragging.
5. Test pause, resume, restart, exit, and mission completion.
6. Check the layout at both desktop and narrow/mobile widths.
7. Check the browser console for errors.

## Code guidelines

- Prefer small, focused changes.
- Keep the game dependency-free unless a new dependency is clearly necessary.
- Avoid creating multiple animation loops or unmanaged audio nodes.
- Keep keyboard and pointer controls consistent with the instructions.
- Preserve the existing dark, parchment-inspired visual identity.

## Commit messages

Use a short action-oriented message, for example:

- `Fix bridge movement at track boundaries`
- `Improve mobile HUD spacing`
- `Document mission completion rules`

Each commit should describe a real change included in that commit.
