import Phaser from 'phaser';
import './style.css';
import { GameScene } from './game/GameScene';
import { Hud } from './ui/hud';

const hud = new Hud();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1b1410',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true },
  disableContextMenu: true,
});

game.scene.add('game', GameScene, true, { hud });

const intro = document.getElementById('intro')!;
document.getElementById('start')!.addEventListener('click', () => {
  intro.hidden = true;
  const scene = game.scene.getScene('game') as GameScene;
  scene.started = true;
  document.getElementById('start')!.textContent = 'Back to the fight';
});

// Handy for debugging in the browser console during development.
if (import.meta.env.DEV) (window as unknown as { styx: Phaser.Game }).styx = game;
