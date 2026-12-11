// Pembaca dan penulis blok berformat Ruang Analis:
// BRIEF-INTEL, LAPOR-INTEL, DATA-IG, DATA-LYNK, DATA-KK, POLA-INTEL, TRAILER-NOVEL, TREN.

export const FORMAT_VERSI = '1.4';

const AKHIR = {
  'BRIEF-INTEL': 'AKHIR-BRIEF', 'LAPOR-INTEL': 'AKHIR-LAPOR', 'DATA-IG': 'AKHIR-DATA', 'DATA-LYNK': 'AKHIR-DATA',
  'DATA-KK': 'AKHIR-DATA', 'POLA-INTEL': 'AKHIR-POLA', 'TRAILER-NOVEL': 'AKHIR-TRAILER', 'TREN': 'AKHIR-TREN', 'RENCANA-MINGGUAN': 'AKHIR-RENCANA',
};

// ---------- angka ----------
export function numCount(v) {
  if (v == null) return null;
  let s = String(v).trim();
  if (!s || s === '-') return null;
  s = s.replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '');
  s = s.replace(/^rp/i, '').replace(/[^0-9.\-]/g, '');
  const n = Number(s);
  return s !== '' && Number.isFinite(n) ? n : null;
}
export function numPct(v) {
  if (v == null) return null;
  let s = String(v).trim().replace('%', '');
  if (!s || s === '-') return null;
  if (s.includes(',') && !s.includes('.')) s = s.replace(',', '.');
  const n = Number(s.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}
export function numRp(v) {
  if (v == null) return null;
  let s = String(v).trim();
  if (!s || s === '-') return null;
  s = s.replace(/^rp\.?/i, '').replace(/\s/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = Number(s.replace(/[^0-9\-]/g, ''));
  return s !== '' && Number.isFinite(n) ? n : null;
}

// ---------- pemindai blok ----------
export function findBlocks(text) {
  const out = [];
  const re = /===([A-Z][A-Z\-]*?)(?:\s+v([\d.]+))?===/g;
  let m;
  const src = String(text || '').replace(/\r\n?/g, '\n');
  while ((m = re.exec(src))) {
    const type = m[1];
    if (!AKHIR[type]) continue;
    const endMarker = `===${AKHIR[type]}===`;
    const start = m.index + m[0].length;
    const end = src.indexOf(endMarker, start);
    if (end < 0) { out.push({ type, versi: m[2] || '', body: src.slice(start), error: `Penanda ${endMarker} tidak ditemukan`, from: m.index, to: src.length }); break; }
    out.push({ type, versi: m[2] || '', body: src.slice(start, end), from: m.index, to: end + endMarker.length, raw: src.slice(m.index, end + endMarker.length) });
    re.lastIndex = end + endMarker.length;
  }
  return out;
}

function cleanLine(line) {
  // buang catatan template seperti "   (opsional)" di ujung baris
  return line.replace(/\s{3,}\([^()]*\)\s*$/, '').trimEnd();
}

// ubah isi blok menjadi daftar [kunci, nilai]; mendukung gaya "A: x / B: y" dalam satu baris
function kvLines(body) {
  const rows = [];
  for (let raw of body.split('\n')) {
    const line = cleanLine(raw);
    if (!line.trim()) continue;
    const parts = /\s\/\s*[A-Z_]+:/.test(line) ? line.split(/\s\/\s*(?=[A-Z_]+:)/) : [line];
    for (const p of parts) {
      const mm = p.trim().match(/^([A-Z][A-Z0-9_]*):\s?(.*)$/);
      if (mm) rows.push([mm[1], mm[2].trim()]);
      else rows.push([null, p.trim()]);
    }
  }
  return rows;
}

const pipes = v => String(v || '').split('|').map(s => s.trim());
const dash = v => (v === undefined || v === null || String(v).trim() === '' || String(v).trim() === '-') ? '' : String(v).trim();

// ---------- BRIEF ----------
export function parseBrief(block) {
  const b = {
    versi: block.versi, id: '', tanggal: '', segmen: '', peran: '', sisi: '', kampanye: '', tujuan: '',
    produk: null, tampilkan: '', novel: null, novelId: '', statusNovel: '', babSumber: '', batasBab: '',
    pola: '', format: '', episode: [], cta: '', kataKunci: '', kodePromo: '', caraAjakan: '', jam: '',
    ukur: '', hindari: '', sumberTrailer: '', lain: {},
  };
  // SUMBER_TRAILER dapat berisi blok TRAILER-NOVEL bersarang
  const idx = block.body.indexOf('SUMBER_TRAILER:');
  let body = block.body;
  if (idx >= 0) {
    b.sumberTrailer = body.slice(idx + 'SUMBER_TRAILER:'.length).trim();
    if (b.sumberTrailer === '-') b.sumberTrailer = '';
    body = body.slice(0, idx);
  }
  for (const [k, v] of kvLines(body)) {
    if (!k) { if (b.episode.length && v.startsWith('(')) continue; continue; }
    switch (k) {
      case 'ID': b.id = v.split(/\s{2,}/)[0].trim(); break;
      case 'TANGGAL': b.tanggal = v; break;
      case 'SEGMEN': b.segmen = v.toLowerCase(); break;
      case 'PERAN': b.peran = v.toLowerCase(); break;
      case 'SISI': b.sisi = dash(v).toLowerCase(); break;
      case 'KAMPANYE': b.kampanye = v; break;
      case 'TUJUAN': b.tujuan = v; break;
      case 'PRODUK': { const p = pipes(v); b.produk = dash(p[0]) ? { nama: p[0], harga: dash(p[1]), tautan: dash(p[2]) } : null; break; }
      case 'TAMPILKAN': b.tampilkan = dash(v); break;
      case 'NOVEL': { const p = pipes(v); b.novel = dash(p[0]) ? { judul: p[0], platform: dash(p[1]), tautan: dash(p[2]) } : null; break; }
      case 'NOVEL_ID': b.novelId = dash(v).toUpperCase(); break;
      case 'STATUS_NOVEL': b.statusNovel = dash(v); break;
      case 'BAB_SUMBER': b.babSumber = dash(v); break;
      case 'BATAS_BAB': b.batasBab = dash(v); break;
      case 'POLA': b.pola = dash(v); break;
      case 'FORMAT': b.format = dash(v); break;
      case 'REELS_VARIAN': b.lain.REELS_VARIAN = v; break; // v1.2 lama
      case 'EPISODE': {
        const p = pipes(v);
        b.episode.push({ no: p[0] || String(b.episode.length + 1), tanggal: dash(p[1]), hook: dash(p[2]), isi: dash(p[3]), format: dash(p[4]) });
        break;
      }
      case 'CTA': b.cta = dash(v); break;
      case 'KATA_KUNCI': b.kataKunci = dash(v).toUpperCase(); break;
      case 'KODE_PROMO': b.kodePromo = dash(v).toUpperCase(); break;
      case 'CARA_AJAKAN': b.caraAjakan = dash(v); break;
      case 'JAM': b.jam = dash(v); break;
      case 'UKUR': b.ukur = dash(v); break;
      case 'HINDARI': b.hindari = dash(v); break;
      default: b.lain[k] = v;
    }
  }
  // konversi REELS_VARIAN lama ke FORMAT v1.3+
  if (b.lain.REELS_VARIAN) {
    const sudut = /sudut/.test(b.lain.REELS_VARIAN);
    b.format = b.format.replace(/\breels\b(?!-)/g, sudut ? 'reels-sudut' : 'reels');
  }
  return b;
}

export function polaKode(b) { const m = String(b.pola || '').match(/P-\d+/); return m ? m[0] : ''; }

export function briefToText(b) {
  const L = [];
  const v = x => (x === undefined || x === null || x === '') ? '-' : x;
  L.push(`===BRIEF-INTEL v${FORMAT_VERSI}===`);
  L.push(`ID: ${v(b.id)}`);
  L.push(`TANGGAL: ${v(b.tanggal)}`);
  L.push(`SEGMEN: ${v(b.segmen)}`);
  L.push(`PERAN: ${v(b.peran)}`);
  L.push(`SISI: ${v(b.sisi)}`);
  L.push(`KAMPANYE: ${v(b.kampanye)}`);
  L.push(`TUJUAN: ${v(b.tujuan)}`);
  L.push(`PRODUK: ${b.produk ? [b.produk.nama, v(b.produk.harga), v(b.produk.tautan)].join(' | ') : '-'}`);
  L.push(`TAMPILKAN: ${v(b.tampilkan)}`);
  if (b.segmen === 'novel' || b.novel || b.novelId) {
    L.push(`NOVEL: ${b.novel ? [b.novel.judul, v(b.novel.platform), v(b.novel.tautan)].join(' | ') : '-'}`);
    L.push(`NOVEL_ID: ${v(b.novelId)}`);
    if (b.segmen === 'novel') L.push(`STATUS_NOVEL: ${v(b.statusNovel)}`);
    if (b.segmen === 'novel') L.push(`BAB_SUMBER: ${v(b.babSumber)}`);
    L.push(`BATAS_BAB: ${v(b.batasBab)}`);
  }
  L.push(`POLA: ${v(b.pola)}`);
  L.push(`FORMAT: ${v(b.format)}`);
  for (const e of b.episode) L.push(`EPISODE: ${[v(e.no), v(e.tanggal), v(e.hook), v(e.isi), v(e.format)].join(' | ')}`);
  L.push(`CTA: ${v(b.cta)}`);
  L.push(`KATA_KUNCI: ${v(b.kataKunci)}`);
  L.push(`KODE_PROMO: ${v(b.kodePromo)}`);
  L.push(`CARA_AJAKAN: ${v(b.caraAjakan)}`);
  L.push(`JAM: ${v(b.jam)}`);
  L.push(`UKUR: ${v(b.ukur)}`);
  L.push(`HINDARI: ${v(b.hindari)}`);
  L.push(`SUMBER_TRAILER: ${b.sumberTrailer ? '\n' + b.sumberTrailer.trim() : '-'}`);
  L.push('===AKHIR-BRIEF===');
  return L.join('\n');
}

// Pemeriksaan aturan format (mengembalikan daftar pesan)
export function validateBrief(b) {
  const err = [], warn = [];
  if (!b.id) err.push('ID kosong (pakai BARU bila belum bernomor).');
  if (!['komik', 'lembar', 'main', 'novel'].includes(b.segmen)) err.push('SEGMEN harus komik, lembar, main, atau novel.');
  if (!['hiburan', 'jembatan', 'jualan'].includes(b.peran)) err.push('PERAN harus hiburan, jembatan, atau jualan.');
  if (!b.episode.length) warn.push('Belum ada baris EPISODE.');
  if (!b.format && b.episode.length && !b.episode.some(e => e.format)) warn.push('Tanpa FORMAT: episode dicatat sebagai tugas, bukan posting.');
  b.episode.forEach((e, i) => { if (e.tanggal && !/^\d{4}-\d{2}-\d{2}$/.test(e.tanggal)) err.push(`EPISODE ${i + 1}: tanggal harus YYYY-MM-DD.`); });
  if (b.kataKunci && !/^[A-Z0-9]+$/.test(b.kataKunci)) err.push('KATA_KUNCI harus satu kata huruf besar tanpa spasi.');
  if ((b.peran === 'jembatan' || b.peran === 'jualan') && b.produk && !b.kodePromo) warn.push('KODE_PROMO wajib untuk jembatan/jualan yang punya PRODUK (format v1.4).');
  if (b.peran === 'hiburan' && b.produk) warn.push('Brief hiburan sebaiknya tanpa PRODUK.');
  if (['komik', 'lembar', 'main'].includes(b.segmen) && (b.peran === 'jembatan' || b.peran === 'jualan') && !b.produk) err.push('PERAN jembatan/jualan di studio komik membutuhkan PRODUK (nama | harga | tautan).');
  if (b.segmen === 'novel' && !b.novelId) warn.push('Segmen novel butuh NOVEL_ID.');
  if (/\bsudut-lain\b/.test(b.format)) warn.push('Gunakan reels-sudut, bukan sudut-lain.');
  // aturan bersama dengan Novela Studio & Kos Tanggal Tua Studio
  if (b.batasBab && !/^\d+$/.test(String(b.batasBab).trim())) err.push('BATAS_BAB harus angka.');
  const fmtSet = new Set(String(b.format || '').split(';').map(x => x.trim()).filter(Boolean));
  b.episode.forEach((e, i) => { for (const f of String(e.format || '').split(';').map(x => x.trim()).filter(Boolean)) if (!fmtSet.has(f)) err.push(`EPISODE ${i + 1}: format "${f}" tidak ada di kolom FORMAT.`); });
  if (b.segmen === 'novel' && b.statusNovel === 'tayang' && !b.novel?.tautan) err.push('Novel berstatus tayang wajib punya tautan di kolom NOVEL.');
  if (b.segmen === 'novel' && b.peran === 'jualan' && !b.novel?.tautan) err.push('Peran jualan (novel) wajib punya tautan di kolom NOVEL.');
  return { err, warn };
}

// ---------- LAPOR ----------
const METRIK = ['TAYANGAN', 'JANGKAUAN', 'SIMPAN', 'BAGIKAN', 'SUKA', 'KOMENTAR', 'KOMENTAR_KATA_KUNCI', 'KUNJUNGAN_PROFIL', 'KLIK_TAUTAN', 'PENGIKUT_BARU'];
export const METRIK_LAPOR = METRIK;
export function parseLapor(block) {
  const r = { versi: block.versi, id: '', tanggalData: '', waktuUkur: '', babTerbit: null, pembacaPerBab: [], penjualan: { jumlah: null, nominal: null }, catatan: '', posting: [] };
  let cur = null;
  for (const [k, v] of kvLines(block.body)) {
    if (!k) continue;
    if (k === 'POSTING') {
      const p = pipes(v);
      cur = { no: p[0] || '', tanggal: dash(p[1]), platform: dash(p[2]).toLowerCase(), tautan: dash(p[3]), m: {} };
      r.posting.push(cur); continue;
    }
    if (METRIK.includes(k)) { if (cur) cur.m[k] = numCount(v); continue; }
    switch (k) {
      case 'ID': r.id = v.split(/\s{2,}/)[0].trim(); break;
      case 'TANGGAL_DATA': r.tanggalData = dash(v); break;
      case 'WAKTU_UKUR': r.waktuUkur = dash(v); break;
      case 'BAB_TERBIT': r.babTerbit = numCount(v); break;
      case 'PEMBACA_PER_BAB': r.pembacaPerBab = dash(v) ? v.split(',').map(s => numCount(s)) : []; break;
      case 'PENJUALAN': { const p = pipes(v); r.penjualan = { jumlah: numCount(p[0]), nominal: numRp(p[1]) }; break; }
      case 'CATATAN': r.catatan = dash(v); break;
      case 'KATA_KUNCI': if (cur) cur.kataKunci = dash(v); break;
      default: break;
    }
  }
  return r;
}

export function laporTemplate(b) {
  const L = [`===LAPOR-INTEL v${FORMAT_VERSI}===`, `ID: ${b.id}`, `TANGGAL_DATA: `, `WAKTU_UKUR: 7 hari`];
  if (b.segmen === 'novel') { L.push('BAB_TERBIT: '); L.push('PEMBACA_PER_BAB: '); }
  L.push('PENJUALAN: - | -', 'CATATAN: -');
  for (const e of b.episode) {
    for (const f of (e.format || b.format || 'carousel').split(';').map(s => s.trim()).filter(Boolean)) {
      L.push(`POSTING: ${e.no} | ${e.tanggal || '-'} | ${f} | `);
      for (const m of ['TAYANGAN', 'JANGKAUAN', 'SIMPAN', 'BAGIKAN', 'KOMENTAR_KATA_KUNCI', 'KUNJUNGAN_PROFIL', 'KLIK_TAUTAN', 'PENGIKUT_BARU']) L.push(`${m}: `);
    }
  }
  L.push('===AKHIR-LAPOR===');
  return L.join('\n');
}

// ---------- DATA ----------
export function parseDataIG(block) {
  const d = { jenis: 'ig', tanggalData: '', periode: 7, pengikut: null, tayangan: null, nonPengikutPersen: null, jangkauan: null, interaksi: null, akunBerinteraksi: null, kunjunganProfil: null, klikTautan: null, interaksiFormat: {}, populer: [] };
  for (const [k, v] of kvLines(block.body)) {
    switch (k) {
      case 'TANGGAL_DATA': d.tanggalData = dash(v); break;
      case 'PERIODE': d.periode = numCount(v) || 7; break;
      case 'PENGIKUT': d.pengikut = numCount(v); break;
      case 'TAYANGAN': d.tayangan = numCount(v); break;
      case 'TAYANGAN_NONPENGIKUT_PERSEN': d.nonPengikutPersen = numPct(v); break;
      case 'JANGKAUAN': d.jangkauan = numCount(v); break;
      case 'INTERAKSI': d.interaksi = numCount(v); break;
      case 'AKUN_BERINTERAKSI': d.akunBerinteraksi = numCount(v); break;
      case 'KUNJUNGAN_PROFIL': d.kunjunganProfil = numCount(v); break;
      case 'KLIK_TAUTAN': d.klikTautan = numCount(v); break;
      case 'INTERAKSI_FORMAT':
        for (const part of v.split(';')) { const mm = part.trim().match(/^([a-z]+)\s+([\d.,]+)/i); if (mm) d.interaksiFormat[mm[1].toLowerCase()] = numPct(mm[2]); }
        break;
      case 'POPULER': { const p = pipes(v); if (dash(p[0])) d.populer.push({ tanggal: p[0], tayangan: numCount(p[1]) }); break; }
      default: break;
    }
  }
  return d;
}
export function parseDataLynk(block) {
  const d = { jenis: 'lynk', tanggalData: '', periode: 7, kunjunganHalaman: null, pembeliUlang: null, produk: [], kode: [] };
  for (const [k, v] of kvLines(block.body)) {
    switch (k) {
      case 'TANGGAL_DATA': d.tanggalData = dash(v); break;
      case 'PERIODE': d.periode = numCount(v) || 7; break;
      case 'KUNJUNGAN_HALAMAN': d.kunjunganHalaman = numCount(v); break;
      case 'PEMBELI_ULANG': d.pembeliUlang = numCount(v); break;
      case 'PRODUK': { const p = pipes(v); if (dash(p[0])) d.produk.push({ nama: p[0], dilihat: numCount(p[1]), terjual: numCount(p[2]), nominal: numRp(p[3]) }); break; }
      case 'KODE': { const p = pipes(v); if (dash(p[0])) d.kode.push({ kode: p[0].toUpperCase(), dipakai: numCount(p[1]), nominal: numRp(p[2]) }); break; }
      default: break;
    }
  }
  return d;
}
export function parseDataKK(block) {
  const d = { jenis: 'kk', tanggalData: '', novelId: '', bab: [], paket: [] };
  for (const [k, v] of kvLines(block.body)) {
    switch (k) {
      case 'TANGGAL_DATA': d.tanggalData = dash(v); break;
      case 'NOVEL_ID': d.novelId = dash(v).toUpperCase(); break;
      case 'BAB': { const p = pipes(v); if (dash(p[0])) d.bab.push({ no: numCount(p[0]), judul: dash(p[1]), dilihat: numCount(p[2]), terjual: numCount(p[3]) }); break; }
      case 'PAKET': { const p = pipes(v); if (dash(p[0])) d.paket.push({ nama: p[0], terjual: numCount(p[1]), nominal: numRp(p[2]) }); break; }
      default: break;
    }
  }
  d.bab.sort((a, b) => (a.no ?? 0) - (b.no ?? 0));
  return d;
}

export function dataToText(d) {
  const v = x => (x === null || x === undefined || x === '') ? '-' : x;
  if (d.jenis === 'ig') {
    const L = ['===DATA-IG v1===', `TANGGAL_DATA: ${v(d.tanggalData)}`, `PERIODE: ${v(d.periode)}`, `PENGIKUT: ${v(d.pengikut)}`, `TAYANGAN: ${v(d.tayangan)}`,
      `TAYANGAN_NONPENGIKUT_PERSEN: ${v(d.nonPengikutPersen)}`, `JANGKAUAN: ${v(d.jangkauan)}`, `INTERAKSI: ${v(d.interaksi)}`, `AKUN_BERINTERAKSI: ${v(d.akunBerinteraksi)}`,
      `KUNJUNGAN_PROFIL: ${v(d.kunjunganProfil)}`, `KLIK_TAUTAN: ${v(d.klikTautan)}`,
      `INTERAKSI_FORMAT: ${Object.entries(d.interaksiFormat || {}).map(([k, x]) => `${k} ${x}`).join('; ') || '-'}`];
    for (const p of d.populer || []) L.push(`POPULER: ${p.tanggal} | ${v(p.tayangan)}`);
    L.push('===AKHIR-DATA==='); return L.join('\n');
  }
  if (d.jenis === 'lynk') {
    const L = ['===DATA-LYNK v1.1===', `TANGGAL_DATA: ${v(d.tanggalData)}`, `PERIODE: ${v(d.periode)}`, `KUNJUNGAN_HALAMAN: ${v(d.kunjunganHalaman)}`, `PEMBELI_ULANG: ${v(d.pembeliUlang)}`];
    for (const p of d.produk || []) L.push(`PRODUK: ${p.nama} | ${v(p.dilihat)} | ${v(p.terjual)} | ${v(p.nominal)}`);
    for (const k of d.kode || []) L.push(`KODE: ${k.kode} | ${v(k.dipakai)} | ${v(k.nominal)}`);
    L.push('===AKHIR-DATA==='); return L.join('\n');
  }
  const L = ['===DATA-KK v1===', `TANGGAL_DATA: ${v(d.tanggalData)}`, `NOVEL_ID: ${v(d.novelId)}`];
  for (const b of d.bab || []) L.push(`BAB: ${v(b.no)} | ${v(b.judul)} | ${v(b.dilihat)} | ${v(b.terjual)}`);
  for (const p of d.paket || []) L.push(`PAKET: ${p.nama} | ${v(p.terjual)} | ${v(p.nominal)}`);
  L.push('===AKHIR-DATA==='); return L.join('\n');
}

export function detectDataType(block) {
  if (block.type === 'DATA-IG') return 'ig';
  if (block.type === 'DATA-LYNK') return 'lynk';
  if (block.type === 'DATA-KK') return 'kk';
  return null;
}

// ---------- POLA ----------
export function parsePola(block) {
  const p = { kode: '', nama: '', berlaku: '', aturan: '', contoh: '' };
  for (const [k, v] of kvLines(block.body)) {
    if (k === 'KODE') p.kode = v.toUpperCase();
    else if (k === 'NAMA') p.nama = v;
    else if (k === 'BERLAKU') p.berlaku = v;
    else if (k === 'ATURAN') p.aturan = v;
    else if (k === 'CONTOH') p.contoh = dash(v);
  }
  return p;
}
export function polaToText(p) {
  return ['===POLA-INTEL v1===', `KODE: ${p.kode}`, `NAMA: ${p.nama}`, `BERLAKU: ${p.berlaku || '-'}`, `ATURAN: ${p.aturan || '-'}`, `CONTOH: ${p.contoh || '-'}`, '===AKHIR-POLA==='].join('\n');
}

// ---------- TRAILER ----------
export function parseTrailer(block) {
  const t = { id: '', novel: '', novelId: '', konflik: '', adegan: '', kutipan: '', pertanyaan: '', terjawabDi: '' };
  for (const [k, v] of kvLines(block.body)) {
    const key = { ID: 'id', NOVEL: 'novel', NOVEL_ID: 'novelId', KONFLIK: 'konflik', ADEGAN: 'adegan', KUTIPAN: 'kutipan', PERTANYAAN: 'pertanyaan', TERJAWAB_DI: 'terjawabDi' }[k];
    if (key) t[key] = v;
  }
  return t;
}

// ---------- TREN ----------
export function parseTren(block) {
  const t = { tanggal: '', ide: [] };
  for (const [k, v] of kvLines(block.body)) {
    if (k === 'TANGGAL') t.tanggal = dash(v);
    if (k === 'IDE') {
      const p = pipes(v);
      if (dash(p[0])) t.ide.push({ judul: p[0], sisi: dash(p[1]).toLowerCase(), peran: dash(p[2]).toLowerCase() || 'hiburan', pola: dash(p[3]), alasan: dash(p[4]), sumber: dash(p[5]), tanggalRelevan: dash(p[6]) });
    }
  }
  return t;
}

// ---------- RENCANA MINGGUAN (dari chat Ruang Analis) ----------
export function parseRencana(block) {
  const r = { minggu: '', fokus: '', catatan: [], kartu: [], lewati: [] };
  for (const [k, v] of kvLines(block.body)) {
    const p = pipes(v);
    if (k === 'MINGGU') r.minggu = dash(v);
    else if (k === 'FOKUS') r.fokus = dash(v);
    else if (k === 'CATATAN') { if (dash(v)) r.catatan.push(v); }
    else if (k === 'KARTU') { if (dash(p[0])) r.kartu.push({ tanggal: p[0], jenis: dash(p[1]).toLowerCase(), hook: dash(p[2]), isi: dash(p[3]) }); }
    else if (k === 'LEWATI') { if (dash(p[0])) r.lewati.push({ tanggal: p[0], jenis: dash(p[1]).toLowerCase() }); }
    else if (k === 'TAMBAH') { if (dash(p[0])) r.kartu.push({ tanggal: p[0], jenis: 'tambahan', sisi: dash(p[1]).toLowerCase(), peran: dash(p[2]).toLowerCase() || 'hiburan', format: dash(p[3]) || 'reels', hook: dash(p[4]), isi: dash(p[5]) }); }
  }
  return r;
}
