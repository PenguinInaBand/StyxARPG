import Phaser from 'phaser';
import './style.css';
import { GameScene } from './game/GameScene';
import { Hud } from './ui/hud';
import { loadSave } from './game/save';
import { CLASSES, CLASS_IDS, currentClass, setCurrentClass, type ClassId } from './data/classes';
import { currentLog, downloadLog, initLogger, log, previousCrash } from './logger';
import { bindSoundSettings, sound } from './game/audio';

initLogger();

// If something goes wrong, show it on screen with the log, so it can be sent to Claude.
function showError(message: string, title = 'Something went wrong.') {
  let box = document.getElementById('crash');
  if (!box) {
    box = document.createElement('div');
    box.id = 'crash';
    box.innerHTML = `<b></b><span>Send the log to Claude. Copy it, or download it as a file.</span><pre></pre>
      <div class="row"><button type="button" data-a="copy">Copy log</button><button type="button" data-a="dl">Download log</button><button type="button" data-a="x">Dismiss</button></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', async (ev) => {
      const a = (ev.target as HTMLElement).dataset.a;
      const text = box!.dataset.log ?? currentLog();
      if (a === 'copy') {
        try { await navigator.clipboard.writeText(text); (ev.target as HTMLElement).textContent = 'Copied'; }
        catch { const pre = box!.querySelector('pre')!; pre.textContent = text; getSelection()?.selectAllChildren(pre); }
      } else if (a === 'dl') downloadLog(text);
      else if (a === 'x') box!.remove();
    });
  }
  box.querySelector('b')!.textContent = title;
  box.querySelector('pre')!.textContent += message + '\n';
  return box;
}
window.addEventListener('error', (e) => showError(`${e.message}\n${e.error?.stack ?? `${e.filename}:${e.lineno}`}`));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason?.stack ?? e.reason)));
window.addEventListener('styx-error', (e) => showError((e as CustomEvent<string>).detail));

const crashed = previousCrash();
if (crashed) {
  const box = showError('Your last session ended without closing normally (a crash, freeze, or closed tab). Its log is saved.', 'Last session ended unexpectedly');
  box.dataset.log = crashed;
}

const hud = new Hud();
bindSoundSettings((muted) => hud.toast(muted ? 'Sound off. Press M to turn it back on.' : 'Sound on'));

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1b1410',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true },
  callbacks: {
    postBoot: (g) => {
      g.canvas.addEventListener('webglcontextlost', () => {
        log('ERROR', 'WebGL context lost');
        showError('The browser lost the WebGL context (the graphics card reset or ran out of memory).');
      });
    },
  },
  disableContextMenu: true,
});

game.scene.add('game', GameScene, true, { hud });

const intro = document.getElementById('intro')!;
const startBtn = document.getElementById('start')!;
const newBtn = document.getElementById('newGame')!;
const cls = currentClass();
const save = loadSave(cls);
if (save) {
  startBtn.textContent = `Continue · Level ${save.level}`;
  newBtn.hidden = false;
} else {
  startBtn.textContent = `Begin as the ${CLASSES[cls].name}`;
}

// Class picker: each class has its own save. Picking another class saves this one and reloads the game as that one.
// The same cards appear on the title screen and in the pause menu; switching from the pause menu goes straight
// back into the fight as the new hero, without stopping at the title screen.
const AUTOSTART_KEY = 'styx-autostart';
function switchClass(id: ClassId, autostart: boolean) {
  if (id === cls) return;
  (game.scene.getScene('game') as GameScene).saveProgress();
  setCurrentClass(id);
  if (autostart) { try { sessionStorage.setItem(AUTOSTART_KEY, '1'); } catch { /* storage blocked */ } }
  log('PLAY', `switching to the ${CLASSES[id].name}`);
  location.reload();
}
function buildClassCards(container: HTMLElement, autostart: boolean) {
  container.innerHTML = '';
  for (const id of CLASS_IDS) {
    const info = CLASSES[id];
    const s = id === cls ? null : loadSave(id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `classcard${id === cls ? ' on' : ''}`;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === cls));
    const lv = id === cls ? (autostart ? 'Playing' : save ? `Level ${save.level}` : 'New') : s ? `Level ${s.level}` : 'New';
    b.innerHTML = `<b>${info.name}</b><span class="lv">${lv}</span><span class="bl">${info.blurb}</span>`;
    b.addEventListener('click', () => switchClass(id, autostart));
    container.appendChild(b);
  }
}
const pick = document.getElementById('classPick')!;
buildClassCards(pick, false);

const pausePick = document.getElementById('pauseClassPick')!;
const pauseHint = document.getElementById('pauseClassHint')!;
const changeBtn = document.getElementById('changeClass')!;
changeBtn.addEventListener('click', () => {
  const open = pausePick.hidden;
  // Rebuilt each time, so the other heroes' levels are current.
  if (open) buildClassCards(pausePick, true);
  pausePick.hidden = pauseHint.hidden = !open;
  changeBtn.setAttribute('aria-expanded', String(open));
});
// Closing the pause menu folds the class list away again.
new MutationObserver(() => {
  if (document.getElementById('paused')!.hidden) { pausePick.hidden = pauseHint.hidden = true; changeBtn.setAttribute('aria-expanded', 'false'); }
}).observe(document.getElementById('paused')!, { attributes: true, attributeFilter: ['hidden'] });
let confirmNew = false;
newBtn.addEventListener('click', () => {
  if (!confirmNew) {
    confirmNew = true;
    newBtn.textContent = `Click again to erase your ${CLASSES[cls].name}`;
    return;
  }
  (game.scene.getScene('game') as GameScene).newGame();
});
function enterGame() {
  intro.hidden = true;
  const scene = game.scene.getScene('game') as GameScene;
  scene.started = true;
  log('PLAY', `entered the Underworld as the ${CLASSES[cls].name}`);
  pick.hidden = true;
  startBtn.textContent = 'Back to the fight';
  newBtn.hidden = true;
}
startBtn.addEventListener('click', enterGame);

// After switching hero from the pause menu, skip the title screen once the scene is ready.
let autostart = false;
try { autostart = sessionStorage.getItem(AUTOSTART_KEY) === '1'; sessionStorage.removeItem(AUTOSTART_KEY); } catch { /* storage blocked */ }
if (autostart) {
  const wait = () => {
    const scene = game.scene.getScene('game') as GameScene | null;
    if (scene?.player) enterGame(); else requestAnimationFrame(wait);
  };
  wait();
}

// Handy for debugging in the browser console during development.
if (import.meta.env.DEV) Object.assign(window, { styx: game, styxSound: sound });

document.getElementById('logBtn')!.addEventListener('click', () => downloadLog(currentLog()));
