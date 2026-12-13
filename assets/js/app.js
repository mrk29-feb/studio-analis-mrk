import { load, hasPassword, setPassword, checkPassword, isUnlocked, lock, exportJson, onChange } from './store.js?v=6';
import { $, download, today } from './util.js?v=6';
import * as rapor from './views/rapor.js?v=6';
import * as strategi from './views/strategi.js?v=6';
import * as kalender from './views/kalender.js?v=6';
import * as data from './views/data.js?v=6';
import * as analisis from './views/analisis.js?v=6';
import * as tren from './views/tren.js?v=6';
import * as ekspor from './views/ekspor.js?v=6';
import * as pengaturan from './views/pengaturan.js?v=6';
import * as hariini from './views/hariini.js?v=6';
import * as minggu from './views/minggu.js?v=6';
import * as hasil from './views/hasil.js?v=6';
import * as iklan from './views/iklan.js?v=6';

// menu utama (v2) + halaman lanjutan yang tetap bisa dibuka dari tautan
const TABS = [
  ['hariini', '📋 Hari Ini', hariini],
  ['minggu', '🗓️ Minggu Ini', minggu],
  ['hasil', '📊 Hasil', hasil],
  ['iklan', '🎯 Reels Iklan', iklan],
  ['pengaturan', '⚙️ Pengaturan', pengaturan],
  ['analisis', 'Analisis lengkap', analisis, true],
  ['rapor', 'Rapor', rapor, true],
  ['strategi', 'Strategi', strategi, true],
  ['kalender', 'Kalender & Brief', kalender, true],
  ['data', 'Data Masuk', data, true],
  ['tren', 'Radar Tren', tren, true],
  ['ekspor', 'Ekspor', ekspor, true],
];

let current = 'hariini';
let params = {};

export function go(tab, p = {}) {
  current = tab; params = p;
  history.replaceState(null, '', '#' + tab);
  render();
}

function render() {
  const nav = $('#nav');
  nav.innerHTML = '';
  for (const [key, label, , hidden] of TABS) {
    if (hidden && key !== current) continue;
    const b = document.createElement('button');
    b.textContent = label; if (key === current) b.classList.add('on');
    b.onclick = () => go(key);
    nav.appendChild(b);
  }
  const view = $('#view');
  view.innerHTML = '';
  const mod = TABS.find(t => t[0] === current)?.[2] || hariini;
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
