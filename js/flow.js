// Match flow: menu → matchup intro → 3D game → back to menus (with stats recorded).
import { TM, state, ARENAS } from './data.js';
import { crest, dress, undress, setStarter, esc, MODES } from './app.js';
import { startGame, stopGame, setGameplayCallbacks, setHighlightCb, game } from './gameplay.js';
import { saveHighlight } from './highlights.js';
import { engine, applyArena, resizeEngine } from './engine3d.js';
import { setGameVolumes } from './audio.js';
import * as stage from './stage.js';
import { stopMusic, startMusic, uiSound } from './menuaudio.js';
import { recordGame } from './store.js';
import { go, toast } from './ui.js';

let matchCtx = null; // { onResult(result, game), returnTo, params } for Franchise / Career games
export function setMatchContext(c) { matchCtx = c; state.contextActive = !!c; }
let inGame = false, recorded = false, anyRecorded = false, watchRaf = 0, introT = [];
export const isInGame = () => inGame;

export function startMatch(mode) {
  state.mode = mode === 'quick' || mode === 'tournament' ? '5v5' : mode;
  setStarter(state.home, state.homeG || 0);
  setStarter(state.away, state.awayG || 0);
  if (mode === 'practice' || mode === 'shootout') return enterGame(mode, 900);
  playIntro(() => enterGame(mode, 0));
}

function playIntro(done) {
  const H = TM[state.home], A = TM[state.away], ar = ARENAS[state.arena] || ARENAS.citadel;
  const el = document.getElementById('intro');
  el.innerHTML = `
    <div class="mi-half l" style="--hc:${H.c}">${crest(H)}<div class="mi-name"><small>${esc(H.city)}</small>${esc(H.name)}</div></div>
    <div class="mi-half r" style="--ac:${A.c}">${crest(A)}<div class="mi-name"><small>${esc(A.city)}</small>${esc(A.name)}</div></div>
    <div class="mi-vs">VS</div>
    <div class="mi-top"><small>Live from ${esc(ar.name)} · ${esc(state.bracketActive ? 'Chel Cup' : MODES.quick.title)}</small><b>${esc(A.a)} at ${esc(H.a)}</b></div>
    <div class="mi-skip">Press Enter to skip</div>`;
  el.classList.remove('leave'); el.classList.add('on');
  uiSound('rise'); stopMusic(1.2);
  let finished = false;
  const finish = () => {
    if (finished) return; finished = true;
    introT.forEach(clearTimeout); introT = [];
    removeEventListener('keydown', skip, true); el.removeEventListener('click', finish);
    done();
    el.classList.add('leave');
    setTimeout(() => { el.classList.remove('on', 'leave'); el.innerHTML = ''; }, 520);
  };
  const skip = e => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); finish(); } };
  introT.push(setTimeout(() => uiSound('impact'), 900));
  introT.push(setTimeout(finish, 3600));
  addEventListener('keydown', skip, true);
  el.addEventListener('click', finish);
  window.__skipIntro = finish;
}

// Online matches: same hand-off into the engine, but the online module starts the game itself.
export function enterOnline(start) {
  stopMusic(0.5);
  dress();
  stage.pauseStage(true);
  document.body.classList.add('in-game');
  inGame = true; recorded = false;
  setGameVolumes();
  start();
  if (engine) { applyArena(ARENAS[state.arena], TM[state.home]); resizeEngine(); }
  watch('5v5', 'online');
}
document.addEventListener('chel:leave-online', () => { const c = matchCtx; setMatchContext(null); if (c && c.cleanup) c.cleanup(); exitGame('online'); });

function enterGame(mode, delay) {
  stopMusic(0.5);
  setTimeout(() => {
    dress();
    stage.pauseStage(true);
    document.body.classList.add('in-game');
    inGame = true; recorded = false;
    setGameVolumes();
    startGame();
    if (engine) {
      applyArena(ARENAS[state.arena], TM[state.home]);
      const q = state.quality;
      engine.renderer.setPixelRatio(q === 'low' ? 0.75 : q === 'medium' ? 1 : Math.min(devicePixelRatio || 1, 2));
      engine.renderer.shadowMap.enabled = q !== 'low';
      resizeEngine();
    }
    document.getElementById('gameStatus').textContent = mode === 'practice' ? 'Practice · no clock, no whistles — Esc to pause' : mode === 'shootout' ? 'Shootout · skate in and score — Space to shoot' : '';
    watch(mode, mode === 'shootout' ? 'shootout' : state.bracketActive ? 'tournament' : mode === 'practice' ? 'practice' : 'quick');
  }, delay);
}

// Watch the live game object for the final whistle so the result is recorded exactly once.
function watch(mode, label) {
  cancelAnimationFrame(watchRaf);
  let seen = null;
  const tick = () => {
    if (!inGame) return;
    if (game && game !== seen) { seen = game; recorded = false; } // Rematch / Restart start a fresh game object
    if (game && game.over && !recorded && mode !== 'practice' && !game.remoteView) {
      recorded = true;
      recordGame({
        mode: label,
        home: state.home, away: state.away, gf: game.score[0], ga: game.score[1],
        sog: game.sog[0], sa: game.sog[1], hits: game.hits[0], pim: game.pim[0], ot: game.period === 'OT'
      });
      if (matchCtx && matchCtx.onResult) try { matchCtx.onResult({ gf: game.score[0], ga: game.score[1], ot: game.period === 'OT', goals: game.goalEvents.slice(), pstats: game.pstats, sog: [...game.sog], saves: [...(game.saves || [0, 0])], hits: [...game.hits] }); } catch (e) { console.error(e); }
    }
    watchRaf = requestAnimationFrame(tick);
  };
  watchRaf = requestAnimationFrame(tick);
}

export function exitGame(target = 'home', params = {}) {
  if (!inGame) { go(target, params, { root: target === 'home' }); return; }
  stopGame();
  undress();
  inGame = false;
  state.bracketActive = false;
  cancelAnimationFrame(watchRaf);
  document.body.classList.remove('in-game');
  document.getElementById('modal').classList.remove('on');
  stage.pauseStage(false);
  startMusic();
  window.dispatchEvent(new Event('chel:refresh'));
  if (recorded) toast('Result saved to your stats');
  go('home', {}, { root: true });
  if (target !== 'home') go(target, params);
}

// gameplay.js calls menuCb('menu') / menuCb('season'); bracketCb is wired by the tournament screen.
export function wireGameplay(bracketCb) {
  setHighlightCb(h => saveHighlight(h));
  setGameplayCallbacks({
    bracketCb,
    menuCb: v => {
      if (v === 'context' || (matchCtx && v === 'menu')) { const c = matchCtx; setMatchContext(null); if (c && c.cleanup) c.cleanup(); return exitGame(c ? c.returnTo : 'home', c ? c.params || {} : {}); }
      return v === 'season' ? exitGame('tournament') : exitGame('home');
    }
  });
}
