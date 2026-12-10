// Mesin hitung: corong per periode, tahap terlemah, statistik pola, catatan otomatis.
import { getState, periodeList, periodeHari, idBase, semuaItem, periodeOf } from './store.js?v=2';
import { diffDays, addDays, today, ratio } from './util.js?v=2';
import { polaKode } from './blocks.js?v=2';

export const TAHAP = [
  { key: 'jangkauan', nama: 'Terjangkau', kpi: 'jangkauanHari', satuan: 'akun/hari' },
  { key: 'tertarik', nama: 'Tertarik', kpi: 'akunHari', satuan: 'akun/hari' },
  { key: 'klik', nama: 'Klik tautan', kpi: 'klikPerProfil', satuan: '% dari kunjungan profil' },
  { key: 'beli', nama: 'Membeli', kpi: 'beliPerKunjungan', satuan: '% dari kunjungan lynk' },
  { key: 'novel', nama: 'Novel bab 1→2', kpi: 'bab12', satuan: '% pembaca lanjut' },
  { key: 'katakunci', nama: 'Komentar kata kunci', kpi: 'komentarRata', satuan: 'per posting jembatan' },
];

export function targetOf(kpi) {
  const t = getState().config.target;
  return {
    jangkauanHari: t.jangkauan30 / 30, akunHari: t.akun30 / 30, klikPerProfil: t.klikPerProfil,
    beliPerKunjungan: t.beliPerKunjungan, bab12: t.bab12, komentarRata: t.komentarKataKunci,
  }[kpi];
}

function inRange(tgl, a, b) { return tgl && diffDays(a, tgl) >= 0 && diffDays(tgl, b) >= 0; }

// snapshot IG yang mewakili periode: diambil di akhir periode (±2 hari); fallback: di dalam periode
export function igFor(p) {
  const ig = getState().data.ig;
  const near = ig.filter(d => inRange(d.tanggalData, addDays(p.akhir, -1), addDays(p.akhir, 2)));
  const inside = ig.filter(d => inRange(d.tanggalData, p.mulai, addDays(p.akhir, 2)));
  const pick = (near.length ? near : inside).sort((a, b) => (a.periode - b.periode) || b.tanggalData.localeCompare(a.tanggalData));
  return pick[0] || null;
}
export function lynkFor(p) {
  const l = getState().data.lynk.filter(d => inRange(d.tanggalData, p.mulai, addDays(p.akhir, 2)));
  return l.sort((a, b) => b.tanggalData.localeCompare(a.tanggalData))[0] || null;
}
export function kkFor(p, novelId) {
  const k = getState().data.kk.filter(d => d.novelId === novelId && diffDays(d.tanggalData, addDays(p.akhir, 2)) >= 0);
  return k.sort((a, b) => b.tanggalData.localeCompare(a.tanggalData))[0] || null;
}
export function baselineIG() {
  const ig = [...getState().data.ig].sort((a, b) => a.tanggalData.localeCompare(b.tanggalData));
  return ig[0] || null;
}

export function liniProduk(nama) {
  const s = getState();
  const n = String(nama || '').toLowerCase();
  for (const r of s.produkLini) { try { if (new RegExp(r.pola, 'i').test(n)) return r.lini; } catch { /* pola salah */ } }
  return 'resale';
}

// posting LAPOR dengan brief terkait
export function semuaPosting() {
  const s = getState();
  const out = [];
  for (const l of s.laporan) {
    const b = s.briefs.find(x => idBase(x.id).toUpperCase() === idBase(l.id).toUpperCase());
    for (const p of l.posting) out.push({ lapor: l, brief: b || null, ...p });
  }
  return out;
}

export function metrikUtama(peran) { return { hiburan: 'BAGIKAN', jembatan: 'KOMENTAR_KATA_KUNCI', jualan: 'KLIK_TAUTAN' }[peran] || 'TAYANGAN'; }

export function kpiPeriode(p) {
  const s = getState();
  const ig = igFor(p), lynk = lynkFor(p);
  const hari = ig ? ig.periode : periodeHari(p);
  const k = { periode: p, ig, lynk, kk: null };
  k.jangkauanHari = ig?.jangkauan != null ? ig.jangkauan / hari : null;
  k.akunHari = ig?.akunBerinteraksi != null ? ig.akunBerinteraksi / hari : null;
  k.klikPerProfil = ig ? ratio(ig.klikTautan, ig.kunjunganProfil) : null;
  const terjual = lynk ? lynk.produk.reduce((a, x) => a + (x.terjual || 0), 0) : null;
  k.pembeli = terjual;
  k.beliPerKunjungan = lynk ? ratio(terjual, lynk.kunjunganHalaman) : null;
  const kk = kkFor(p, s.config.novelAktif);
  k.kk = kk;
  if (kk) { const b1 = kk.bab.find(b => b.no === 1), b2 = kk.bab.find(b => b.no === 2); k.bab12 = b1 && b2 ? ratio(b2.dilihat, b1.dilihat) : null; }
  else k.bab12 = null;
  const pj = semuaPosting().filter(x => x.brief?.peran === 'jembatan' && inRange(x.tanggal, p.mulai, p.akhir) && x.m.KOMENTAR_KATA_KUNCI != null);
  k.komentarRata = pj.length ? pj.reduce((a, x) => a + x.m.KOMENTAR_KATA_KUNCI, 0) / pj.length : null;
  k.nKomentar = pj.length;
  // penjualan per lini
  const lini = Object.fromEntries(s.config.lini.map(l => [l, 0]));
  let total = null;
  if (lynk) { total = 0; for (const x of lynk.produk) { const l = liniProduk(x.nama); lini[l] = (lini[l] || 0) + (x.nominal || 0); total += x.nominal || 0; } }
  for (const kd of s.data.kk.filter(d => inRange(d.tanggalData, p.mulai, addDays(p.akhir, 2)))) {
    for (const pk of kd.paket) if (pk.nominal) { lini.novel = (lini.novel || 0) + pk.nominal; total = (total || 0) + pk.nominal; }
  }
  for (const l of s.laporan.filter(l => l.tanggalData && inRange(l.tanggalData, p.mulai, addDays(p.akhir, 2)))) {
    const b = s.briefs.find(x => idBase(x.id).toUpperCase() === idBase(l.id).toUpperCase());
    if (b?.segmen === 'novel' && l.penjualan?.nominal) { lini.novel = (lini.novel || 0) + l.penjualan.nominal; total = (total || 0) + l.penjualan.nominal; }
  }
  k.penjualan = total; k.lini = lini;
  k.kodePromo = lynk ? lynk.kode : [];
  return k;
}

export function tahapTerlemah(k) {
  const skor = [];
  for (const t of TAHAP) {
    const v = k[t.kpi], tg = targetOf(t.kpi);
    if (v == null || !tg) continue;
    skor.push({ ...t, nilai: v, target: tg, capai: v / tg });
  }
  skor.sort((a, b) => a.capai - b.capai);
  return { terlemah: skor[0] || null, skor };
}

// periode terakhir yang sudah punya data (untuk rapor bawaan)
export function periodeAktif() {
  const list = periodeList();
  const t = today();
  const cur = list.find(p => diffDays(p.mulai, t) >= 0 && diffDays(t, p.akhir) >= 0) || list[0];
  return { list, cur };
}

// ---------- statistik pola & peran ----------
export function statPosting(filterFn = () => true) {
  const rows = semuaPosting().filter(x => x.brief && filterFn(x));
  const group = (keyFn) => {
    const g = {};
    for (const r of rows) {
      const k = keyFn(r) || '(tanpa)';
      g[k] = g[k] || { n: 0, sum: {}, cnt: {} };
      g[k].n++;
      for (const [m, v] of Object.entries(r.m)) if (v != null) { g[k].sum[m] = (g[k].sum[m] || 0) + v; g[k].cnt[m] = (g[k].cnt[m] || 0) + 1; }
    }
    return Object.entries(g).map(([k, v]) => ({ k, n: v.n, avg: Object.fromEntries(Object.keys(v.sum).map(m => [m, v.sum[m] / v.cnt[m]])) }));
  };
  return {
    rows,
    peran: group(r => r.brief.peran),
    sisi: group(r => r.brief.sisi),
    pola: group(r => polaKode(r.brief)),
    format: group(r => r.platform && /reel/.test(r.platform) ? 'reels' : (r.platform || '').includes('carousel') ? 'carousel' : (r.platform || '-')),
    jam: group(r => (/^1[0-8]/.test(r.brief.jam) ? '15–18' : /^(19|2)/.test(r.brief.jam) ? '19–21' : r.brief.jam || '-')),
  };
}

export function saranPola() {
  const s = getState();
  const st = statPosting();
  const perPeran = Object.fromEntries(st.peran.map(g => [g.k, g]));
  return s.pola.map(p => {
    const rows = st.rows.filter(r => polaKode(r.brief) === p.kode);
    const n = rows.length;
    if (n < 3) return { kode: p.kode, n, saran: 'data belum cukup', rasio: null };
    const peran = rows[0].brief.peran, m = metrikUtama(peran);
    const vals = rows.map(r => r.m[m]).filter(v => v != null);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    const base = perPeran[peran]?.avg?.[m];
    const rasio = avg != null && base ? avg / base : null;
    let saran = 'pertahankan uji';
    if (rasio != null && rasio >= 1) saran = 'layak naik ke terbukti';
    else if (rasio != null && rasio < 0.8) saran = 'pertimbangkan pensiun';
    return { kode: p.kode, n, saran, rasio, metrik: m };
  });
}

// ---------- catatan otomatis (berbasis aturan, tanpa AI) ----------
export function catatanOtomatis() {
  const s = getState();
  const notes = [];
  const { list, cur } = periodeAktif();
  const idx = list.indexOf(cur);
  const sekarang = kpiPeriode(cur);
  const prev = idx > 0 ? kpiPeriode(list[idx - 1]) : null;
  const prev2 = idx > 1 ? kpiPeriode(list[idx - 2]) : null;
  const { skor } = tahapTerlemah(sekarang.ig || sekarang.lynk || sekarang.kk ? sekarang : (prev || sekarang));
  for (const x of skor) if (x.capai < 0.5) notes.push({ lvl: 'warn', teks: `${x.nama} baru ${Math.round(x.capai * 100)}% dari target.` });
  if (prev && prev2 && sekarang.klikPerProfil != null && prev.klikPerProfil != null && prev2.klikPerProfil != null && sekarang.klikPerProfil < prev.klikPerProfil && prev.klikPerProfil < prev2.klikPerProfil)
    notes.push({ lvl: 'warn', teks: 'Klik tautan ÷ kunjungan profil turun dua periode berturut-turut.' });
  const kk = sekarang.kk || (prev && prev.kk);
  if (kk) { const b1 = kk.bab.find(b => b.no === 1), b2 = kk.bab.find(b => b.no === 2); if (b1?.dilihat && b2 && b2.dilihat / b1.dilihat < 0.4) notes.push({ lvl: 'warn', teks: `Novel ${kk.novelId}: bab 1→2 baru ${Math.round(b2.dilihat / b1.dilihat * 100)}% (di bawah 40%).` }); }
  for (const sp of saranPola()) if (sp.n >= 3 && (s.pola.find(p => p.kode === sp.kode)?.status === 'uji')) notes.push({ lvl: 'info', teks: `Pola ${sp.kode} sudah ${sp.n} posting: siap dinilai (${sp.saran}).` });
  const t = today();
  const lapIds = new Set(s.laporan.map(l => idBase(l.id).toUpperCase()));
  let belumTerbit = 0, telatLapor = 0;
  for (const it of semuaItem()) {
    if (it.format === '' || it.format === '-') continue;
    if (diffDays(it.tanggal, t) > 0 && (it.ep.status || 'rencana') === 'rencana') belumTerbit++;
    if ((it.ep.status === 'terbit') && diffDays(it.tanggal, t) > 7 && !lapIds.has(idBase(it.brief.id).toUpperCase())) telatLapor++;
  }
  if (belumTerbit) notes.push({ lvl: 'info', teks: `${belumTerbit} episode sudah lewat tanggal tapi masih berstatus "rencana". Tandai terbit atau geser jadwal.` });
  if (telatLapor) notes.push({ lvl: 'warn', teks: `${telatLapor} posting terbit lebih dari 7 hari tanpa LAPOR.` });
  for (const b of s.briefs) {
    if (b.status === 'batal') continue;
    if ((b.peran === 'jembatan' || b.peran === 'jualan') && b.produk && !b.kodePromo) notes.push({ lvl: 'warn', teks: `Brief ${b.id} punya produk tanpa KODE_PROMO; pembelian tidak bisa dilacak.` });
  }
  const aktif = s.kampanye.filter(k => k.kodePromo && diffDays(k.mulai, t) >= 0 && diffDays(t, k.akhir) >= 0);
  if (aktif.length && !s.data.lynk.length) notes.push({ lvl: 'info', teks: `Kode promo aktif (${aktif.map(k => k.kodePromo).join(', ')}) belum punya data pemakaian dari lynk.` });
  // beban gambar baru
  const p = periodeOf(t);
  if (p) {
    const sudut = semuaItem().filter(it => /reels-sudut/.test(it.format) && diffDays(p.mulai, it.tanggal) >= 0 && diffDays(it.tanggal, p.akhir) >= 0).length;
    if (sudut >= 3) notes.push({ lvl: 'info', teks: `${sudut} episode reels-sudut minggu ini: butuh banyak gambar baru dari Gemini.` });
  }
  if (!notes.length) notes.push({ lvl: 'ok', teks: 'Tidak ada peringatan. Lanjutkan ritme.' });
  return notes;
}
