import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from './config';
import { AudioScene, BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldScene } from './scenes/WorldScene';
import { UIScene } from './scenes/UIScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W,
  height: VIEW_H,
  pixelArt: true,
  backgroundColor: '#2b2233',
  physics: { default: 'arcade', arcade: { debug: false } },
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, AudioScene, WorldScene, UIScene, TitleScene],
});

// Scale the game by whole art pixels only (each art pixel is 2 canvas pixels),
// so pixel art stays crisp and never shimmers when the view scrolls.
const fit = () => {
  const k = Math.max(1, Math.floor(Math.min(window.innerWidth / (VIEW_W / 2), window.innerHeight / (VIEW_H / 2))));
  game.scale.setZoom(k / 2);
};
window.addEventListener('resize', fit);
fit();

// Handy for testing in the browser console.
(window as unknown as { game: Phaser.Game }).game = game;
