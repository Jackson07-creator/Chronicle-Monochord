# Changelog

Notable project changes are recorded here.

## Unreleased

- Made the sound toggle available on the pause screen and synchronized its state between screens.

- Added clear HUD warnings when time or integrity becomes critically low.
- Added current stage progress to the mission header.

- Added an in-game sound toggle that mutes and restores both synthesized effects and the ambient audio layer.

- Moved the integrity meter into the main HUD so it stays aligned with the other stats across screen sizes.

- Reduced canvas particles and screen shake when the operating system requests reduced motion.
- Added pointer-capture and window-focus cleanup to prevent a stuck drag interaction.
- Added a custom monochord favicon and linked it from the page metadata.
- Suspend Web Audio while the tab is in the background and resume it when gameplay resumes.

- Automatically pause an active game when the browser tab becomes hidden, so players do not lose time while away.
- Improved the instructions screen on short displays so its content can scroll instead of being clipped.

- Clarified keyboard and pointer controls in the instructions and game HUD.
- Added accessible labels for the game screens and canvas.
- Added visible keyboard focus styling and compact-height layout adjustments.
- Added explicit cleanup for ambient audio oscillators when leaving or restarting a game.
- Expanded the README with setup, gameplay rules, controls, and project structure.

## Initial repository version

- Added the two-mission monochord ratio puzzle.
- Added Canvas-based instrument rendering, moving ink hazards, timer, integrity, and stage progression.
- Added synthesized sound effects and keyboard / pointer input.
