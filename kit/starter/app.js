// Respiro: a tiny breathing guide. No framework, no dependencies.
const TEXT = {
  it: {
    tagline: 'Un minuto per respirare meglio.',
    start: 'Inizia', stop: 'Ferma', ready: 'Pronto?', cycles: (n) => `Respiri completati: ${n}`,
    in: 'Inspira', hold: 'Trattieni', out: 'Espira', privacy: 'Informativa sulla privacy',
    modes: { calm: 'Calma', box: 'Quadrato', sleep: '4-7-8' },
  },
  en: {
    tagline: 'One minute to breathe better.',
    start: 'Start', stop: 'Stop', ready: 'Ready?', cycles: (n) => `Breaths completed: ${n}`,
    in: 'Breathe in', hold: 'Hold', out: 'Breathe out', privacy: 'Privacy policy',
    modes: { calm: 'Calm', box: 'Box', sleep: '4-7-8' },
  },
};
// [phase, seconds]
const MODES = {
  calm: [['in', 4], ['out', 6]],
  box: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]],
  sleep: [['in', 4], ['hold', 7], ['out', 8]],
};

const lang = (navigator.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en';
const t = TEXT[lang];
document.documentElement.lang = lang;

const $ = (id) => document.getElementById(id);
const orb = $('orb');
const toggle = $('toggle');
const phaseEl = $('phase');
const counterEl = $('counter');
const modesEl = $('modes');

let mode = MODES[location.hash.slice(1)] ? location.hash.slice(1) : localStorage.getItem('mode') || 'calm';
if (!MODES[mode]) mode = 'calm';
let timer = null;
let cycles = 0;

$('tagline').textContent = t.tagline;
$('privacy').textContent = t.privacy;
phaseEl.textContent = t.ready;

function renderModes() {
  modesEl.replaceChildren(...Object.keys(MODES).map((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === mode));
    b.textContent = t.modes[id];
    b.addEventListener('click', () => { mode = id; localStorage.setItem('mode', id); if (timer) stop(); renderModes(); });
    return b;
  }));
}

function setOrb(scale, seconds) {
  orb.style.transitionDuration = `${seconds}s`;
  orb.style.transform = `scale(${scale})`;
}

function step(index) {
  const [phase, seconds] = MODES[mode][index % MODES[mode].length];
  phaseEl.textContent = t[phase];
  if (phase === 'in') setOrb(1, seconds);
  if (phase === 'out') setOrb(0.6, seconds);
  if (index % MODES[mode].length === MODES[mode].length - 1) { cycles += 1; counterEl.textContent = t.cycles(cycles); }
  timer = setTimeout(() => step(index + 1), seconds * 1000);
}

function start() {
  cycles = 0;
  counterEl.textContent = '';
  toggle.textContent = t.stop;
  step(0);
}

function stop() {
  clearTimeout(timer);
  timer = null;
  toggle.textContent = t.start;
  phaseEl.textContent = t.ready;
  setOrb(0.6, 1);
}

toggle.textContent = t.start;
toggle.addEventListener('click', () => (timer ? stop() : start()));
renderModes();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional at runtime */ });
}
