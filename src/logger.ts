// Crash logger. Keeps the last few hundred game events in memory and in localStorage,
// so the log survives even if the tab freezes or the browser kills it.
// On the next load it notices the previous session didn't end normally and offers the log.

const KEY = 'styx-log';
const MAX_LINES = 400;
const SAVE_EVERY_MS = 2000;

interface Session { id: string; started: string; ended: boolean; lines: string[] }

let session: Session = { id: Math.random().toString(36).slice(2, 8), started: new Date().toISOString(), ended: false, lines: [] };
let previous: Session | null = null;
let dirty = false;
const t0 = performance.now();

function read(): Session[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Session[]; } catch { return []; }
}

function save() {
  if (!dirty) return;
  dirty = false;
  try {
    const others = read().filter((s) => s.id !== session.id).slice(-2);
    localStorage.setItem(KEY, JSON.stringify([...others, session]));
  } catch {
    // Storage blocked or full; the in-memory log still works.
  }
}

export function log(kind: string, detail = '') {
  const t = ((performance.now() - t0) / 1000).toFixed(1).padStart(7);
  session.lines.push(`${t}s  ${kind.padEnd(8)} ${detail}`);
  if (session.lines.length > MAX_LINES) session.lines.splice(0, session.lines.length - MAX_LINES);
  dirty = true;
  if (kind === 'ERROR' || kind === 'FREEZE') save();
}

export function initLogger() {
  const all = read();
  previous = all.reverse().find((s) => !s.ended) ?? null;
  log('START', `${navigator.userAgent} · ${window.innerWidth}x${window.innerHeight} · dpr ${window.devicePixelRatio}`);
  window.setInterval(save, SAVE_EVERY_MS);
  window.addEventListener('pagehide', () => { session.ended = true; dirty = true; save(); });
  window.addEventListener('error', (e) => log('ERROR', `${e.message}\n${e.error?.stack ?? `${e.filename}:${e.lineno}:${e.colno}`}`));
  window.addEventListener('unhandledrejection', (e) => log('ERROR', `Unhandled promise: ${String(e.reason?.stack ?? e.reason)}`));

  // Watchdog: if the page stops running for over a second, note how long it was frozen.
  let last = performance.now();
  window.setInterval(() => {
    const now = performance.now();
    if (now - last > 1500 && document.visibilityState === 'visible') log('FREEZE', `page was unresponsive for ${((now - last) / 1000).toFixed(1)}s`);
    last = now;
  }, 500);
  document.addEventListener('visibilitychange', () => log('TAB', document.visibilityState));
}

/** The log of a previous session that didn't close normally (a crash or freeze), if there is one. */
export function previousCrash(): string | null {
  return previous && previous.lines.length ? format(previous) : null;
}

export function currentLog(): string {
  return format(session);
}

function format(s: Session) {
  const status = s === session ? 'current session' : s.ended ? 'closed normally' : 'did not close normally';
  return `Styx log · session ${s.id} · started ${s.started} · ${status}\n` + s.lines.join('\n');
}

export function downloadLog(text: string) {
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `styx-log-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
