# Manual Test Checklist

Use this checklist after changing gameplay, input, audio, or layout. These are manual test cases; check them in a browser rather than assuming a code change has passed.

## Main menu and navigation

- [ ] The main menu loads without console errors.
- [ ] Start Experience opens mission selection.
- [ ] How to Play opens the full instructions screen.
- [ ] Back buttons return to the expected screen.
- [ ] Mission descriptions correctly identify the stage counts and hazards.

## Mission 1

- [ ] Mission 1 starts with three stages.
- [ ] The target ratio and current ratio are visible.
- [ ] A / D and left / right arrows move the bridge in the expected directions.
- [ ] W / S and up / down arrows use the documented horizontal mapping.
- [ ] Mouse and touch dragging move the bridge.
- [ ] Reaching the target completes the stage.
- [ ] Stage progress updates and the next stage begins.
- [ ] Completing the third stage shows the success screen.

## Mission 2

- [ ] Mission 2 starts with four stages.
- [ ] Ink hazards appear and move within the play area.
- [ ] Contact with an ink hazard reduces integrity and time.
- [ ] The game ends when integrity or time reaches zero.
- [ ] Completing all four stages shows the success screen.

## Game controls and state

- [ ] Pause stops gameplay and the timer.
- [ ] Resume continues the current stage.
- [ ] Switching to another browser tab pauses an active game.
- [ ] Returning to the tab leaves the game paused until Resume is selected.
- [ ] Restart begins the selected mission from its first stage.
- [ ] Exit returns to the main menu.
- [ ] Sound can be muted and restored from both the game and pause screens.
- [ ] The sound toggle label stays synchronized when switching screens.

## Responsive and accessibility checks

- [ ] Layout remains usable at desktop and mobile widths.
- [ ] Instructions remain readable on short screens.
- [ ] The integrity meter stays aligned with the other HUD values.
- [ ] Low time and low integrity warnings are visible.
- [ ] Keyboard focus is visible when navigating buttons.
- [ ] Reduced-motion preference suppresses canvas particles and screen shake.
- [ ] Dragging ends safely if pointer capture is lost or the window loses focus.

## Browser checks

- [ ] No JavaScript errors appear in the browser console.
- [ ] No missing project files appear in the Network panel.
- [ ] Test in at least one Chromium-based browser and one other modern browser when available.

