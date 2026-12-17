import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import Phaser from 'phaser';
import './style.css';
import { BattleScene, VIEW } from './BattleScene';
import { Controller } from './controller';

const scene = new BattleScene();
scene.onReady = () => {
  const ctrl = new Controller(scene);
  const params = new URLSearchParams(location.search);
  const enc = params.get('combat');
  if (params.get('difficulte') === 'heroique') ctrl.hud.difficulty = 'heroique';
  if (enc) ctrl.start(enc);
  else ctrl.hud.showMenu();
  (window as unknown as { ctrl: Controller }).ctrl = ctrl;
};

document.fonts.load('16px "Pixelify Sans"').finally(() => {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'board',
    width: VIEW,
    height: VIEW,
    pixelArt: true,
    backgroundColor: '#0b0710',
    scene: [scene],
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
});
