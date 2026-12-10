import { load, hasPassword, setPassword, checkPassword, isUnlocked, lock, exportJson, onChange } from './store.js';
import { $, download, today } from './util.js';
import * as rapor from './views/rapor.js';
import * as strategi from './views/strategi.js';
import * as kalender from './views/kalender.js';
import * as data from './views/data.js';
import * as analisis from './views/analisis.js';
import * as tren from './views/tren.js';
import * as ekspor from './views/ekspor.js';
import * as pengaturan from './views/pengaturan.js';

const TABS = [
  ['rapor', '📊 Rapor', rapor],
  ['strategi', '🎯 Strategi', strategi],
  ['kalender', '🗓️ Kalender & Brief', kalender],
  ['data', '📥 Data Masuk', data],
  ['analisis', '🔬 Analisis', analisis],
  ['tren', '📡 Radar Tren', tren],
  ['ekspor', '📤 Ekspor', ekspor],
  ['pengaturan', '⚙️ Pengaturan', pengaturan],
];

let current = 'rapor';
let params = {};

export function go(tab, p = {}) {
  current = tab; params = p;
  history.replaceState(null, '', '#' + tab);
  render();
}

function render() {
  const nav = $('#nav');
  nav.innerHTML = '';
  for (const [key, label] of TABS) {
    const b = document.createElement('button');
    b.textContent = label; if (key === current) b.classList.add('on');
    b.onclick = () => go(key);
    nav.appendChild(b);
  }
  const view = $('#view');
  view.innerHTML = '';
  const mod = TABS.find(t => t[0] === current)?.[2] || rapor;
  try { mod.render(view, { go, params, rerender: render }); }
  catch (e) { console.error(e); view.innerHTML = `<div class="note err">Terjadi kesalahan saat menampilkan halaman: ${String(e.message || e)}</div>`; }
  params = {};
}

function startApp() {
  $('#gate').hidden = true;
  $('#app').hidden = false;
  load();
  const h = location.hash.replace('#', '');
  if (TABS.some(t => t[0] === h)) current = h;
  $('#btn-backup').onclick = () => download(`studio-analis-cadangan-${today()}.json`, exportJson());
  $('#btn-lock').onclick = () => { lock(); location.reload(); };
  onChange(() => {}); // perubahan data dirender ulang oleh tiap tampilan bila perlu
  render();
}

function gate() {
  const g = $('#gate'), form = $('#gate-form'), p1 = $('#gate-pass'), p2 = $('#gate-pass2'), msg = $('#gate-msg'), btn = $('#gate-btn');
  g.hidden = false;
  const baru = !hasPassword();
  if (baru) { msg.textContent = 'Pertama kali: buat kata sandi untuk perangkat ini.'; p2.hidden = false; p2.required = true; btn.textContent = 'Buat & masuk'; }
  form.onsubmit = async e => {
    e.preventDefault();
    if (baru) {
      if (p1.value !== p2.value) { msg.textContent = 'Kata sandi tidak sama.'; return; }
      await setPassword(p1.value); startApp();
    } else if (await checkPassword(p1.value)) startApp();
    else { msg.textContent = 'Kata sandi salah.'; p1.value = ''; p1.focus(); }
  };
  p1.focus();
}

if (isUnlocked()) startApp(); else gate();
