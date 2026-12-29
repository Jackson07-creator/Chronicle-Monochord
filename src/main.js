import { Game } from './Game.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('Chronicle Monochord: #game-canvas not found.');
    return;
  }

  const game = new Game(canvas);
  game.start();
});
