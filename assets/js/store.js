// Penyimpanan: semua data hanya di browser (localStorage) + cadangan JSON.
// Tidak ada data bisnis yang masuk ke repo.
import { seedState } from './seed.js?v=7';
import { today, addDays, mondayOf, diffDays, iso, parseIso } from './util.js?v=7';

const KEY = 'studio-analis-mrk:data';
const PASS = 'studio-analis-mrk:pass';
const SESI = 'studio-analis-mrk:sesi';
export const SKEMA = 1;

let state = null;
const listeners = new Set();

export function getState() { return state; }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? JSON.parse(raw) : seedState();
  } catch { state = seedState(); }
  migrate(state);
  save(false);
  return state;
}
export function save(notify = true) {
  state.diubah = new Date().toISOString();
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { console.error(e); alert('Penyimpanan browser penuh atau diblokir. Segera unduh cadangan JSON.'); }
  if (notify) listeners.forEach(fn => fn(state));
}
export function update(mutator) { mutator(state); save(); }

function migrate(s) {
  s.skema = s.skema || SKEMA;
  s.config = s.config || {};
  s.briefs = s.briefs || []; s.laporan = s.laporan || []; s.pola = s.pola || []; s.kampanye = s.kampanye || [];
  s.eksperimen = s.eksperimen || []; s.tren = s.tren || []; s.momen = s.momen || []; s.hook = s.hook || []; s.cta = s.cta || [];
  s.data = s.data || { ig: [], lynk: [], kk: [] };
  s.produkLini = s.produkLini || [];
  s.catatanSesi = s.catatanSesi || [];
  s.kartu = s.kartu || {};
  s.rencana = s.rencana || {};
  s.tambahan = s.tambahan || [];
  s.pindah = s.pindah || {};
  if (!s.config.plan) {
    // v2: rencana otomatis. Brief harian novel lama (seri 006) diambil alih kartu otomatis.
    s.config.plan = {
      novel: [
        { novelId: 'KOTABARU', judul: 'Menghitung Pulang di Kotabaru', tautan: 'https://karyakarsa.com/bylia', jumlahBab: 10, babAcuan: 6, tanggalAcuan: '2026-12-10', gratis: 3 },
        { novelId: 'SURATHUJAN', judul: 'Surat Hujan di Toko Pijar', tautan: 'https://karyakarsa.com/bylia', jumlahBab: 20, babAcuan: 3, tanggalAcuan: '2026-12-19', gratis: 3 },
      ],
      saluran: { carousel: true, reels: true, story: true, threads: true, tiktok: false, facebook: false },
    };
    for (const b of s.briefs) if (b.segmen === 'novel' && b.peran === 'jualan' && b.novelId === 'KOTABARU' && /^006/.test(b.id)) b.status = 'batal';
    s.versiApp = 2;
  }
  // v3: genre + status per novel; semua judul byLia ikut (yang belum terjadwal tidak masuk rencana harian).
  if (!s.config.plan.novelV3) {
    const N = s.config.plan.novel = s.config.plan.novel || [];
    const GENRE = { KOTABARU: 'Romance', SURATHUJAN: 'Misteri romantis', BLOKC: 'Komedi romantis' };
    for (const n of N) {
      if (!n.genre) n.genre = GENRE[n.novelId] || '';
      if (!n.status) n.status = 'otomatis';
    }
    if (!N.some(n => /blok\s*c/i.test(n.judul || '') || n.novelId === 'BLOKC'))
      N.push({ novelId: 'BLOKC', judul: 'Alamat yang Salah di Blok C', tautan: 'https://karyakarsa.com/bylia', jumlahBab: 10, babAcuan: 5, tanggalAcuan: '', gratis: 5, genre: GENRE.BLOKC, status: 'segera' });
    s.config.plan.novelV3 = true;
  }
  const HOOK_GANTI = { '001|1': 'Pak RT sudah sampai duluan. Kamu bisa?', '001|2': 'Kalah cepat sama anak 8 tahun…', '001|3': 'Siapa juara ronde terakhir?', '003|1': 'Kejutan kecil buat Ibu, dibantu Om Dodo' };
  for (const b of s.briefs) for (const e of b.episode || []) if (/^Hook Reels berbeda/.test(e.hook || '')) e.hook = HOOK_GANTI[`${idBase(b.id)}|${e.no}`] || 'Versi 15 detik: tebak ending-nya';
  for (const b of s.briefs) if (b.novelId === 'KOTABARU' && b.novel && !b.novel.tautan) b.novel.tautan = 'https://karyakarsa.com/bylia';
}

// ---------- kata sandi (gerbang sederhana; bukan pengaman sungguhan) ----------
async function sha(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sam:' + text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export function hasPassword() { return !!localStorage.getItem(PASS); }
export async function setPassword(p) { localStorage.setItem(PASS, await sha(p)); sessionStorage.setItem(SESI, '1'); }
export async function checkPassword(p) {
  const ok = (await sha(p)) === localStorage.getItem(PASS);
  if (ok) sessionStorage.setItem(SESI, '1');
  return ok;
}
export function isUnlocked() { return sessionStorage.getItem(SESI) === '1'; }
export function lock() { sessionStorage.removeItem(SESI); }

// ---------- cadangan ----------
export function exportJson() { return JSON.stringify({ app: 'studio-analis-mrk', skema: SKEMA, diekspor: new Date().toISOString(), state }, null, 1); }
export function importJson(text) {
  const obj = JSON.parse(text);
  const s = obj.state || obj;
  if (!s.briefs || !s.config) throw new Error('File cadangan tidak dikenali.');
  migrate(s); state = s; save();
}
export function resetAll() { state = seedState(); migrate(state); save(); }

// ---------- ID brief ----------
export function idNum(id) { const m = String(id).match(/^(\d+)/); return m ? Number(m[1]) : 0; }
export function idBase(id) { return String(id).replace(/-r\d+$/i, ''); }
export function idRev(id) { const m = String(id).match(/-r(\d+)$/i); return m ? Number(m[1]) : 1; }
export function nextId() {
  const max = Math.max(state.config.idTerakhir || 0, ...state.briefs.map(b => idNum(b.id)));
  return String(max + 1).padStart(3, '0');
}
export function findBrief(id) {
  const base = idBase(id).toUpperCase();
  return state.briefs.find(b => idBase(b.id).toUpperCase() === base);
}

// ---------- periode ----------
// Periode 0: tanggal mulai s.d. Minggu pertama. Setelah itu Senin–Minggu.
export function periodeList(upTo = today()) {
  const mulai = state.config.periodeMulai;
  const akhir0 = addDays(mondayOf(mulai), 6);
  const list = [{ no: 0, mulai, akhir: akhir0, label: 'Periode 0 (pembuka)' }];
  let m = addDays(akhir0, 1), n = 1;
  const batas = addDays(upTo, 7);
  while (diffDays(m, batas) >= 0 && n < 400) { list.push({ no: n, mulai: m, akhir: addDays(m, 6), label: `Periode ${n}` }); m = addDays(m, 7); n++; }
  return list;
}
export function periodeOf(tgl) {
  return periodeList(addDays(tgl, 7)).find(p => diffDays(p.mulai, tgl) >= 0 && diffDays(tgl, p.akhir) >= 0) || null;
}
export function periodeHari(p) { return diffDays(p.mulai, p.akhir) + 1; }

// ---------- episode sebagai item kalender ----------
export function semuaItem() {
  const items = [];
  for (const b of state.briefs) {
    if (b.status === 'batal') continue;
    b.episode.forEach((e, i) => {
      if (!e.tanggal) return;
      items.push({ brief: b, ep: e, idx: i, tanggal: e.tanggal, format: e.format || b.format || '', jam: b.jam || '' });
    });
  }
  return items;
}

export function laneOf(item) {
  const f = (item.format || '').toLowerCase().trim();
  if (!f || f === '-') return 'T';
  if (!/carousel|reels|video/.test(f)) return 'C';
  const jam = String(item.jam || '');
  const h = Number((jam.match(/(\d{1,2})[.:]/) || [])[1]);
  if (Number.isFinite(h) && h >= 19) return 'B';
  if (Number.isFinite(h) && h < 19) return 'A';
  return item.brief.sisi === 'pipit' ? 'A' : 'B';
}

export function daysOf(p) { const out = []; for (let d = p.mulai; diffDays(d, p.akhir) >= 0; d = addDays(d, 1)) out.push(d); return out; }
export { iso, parseIso };
