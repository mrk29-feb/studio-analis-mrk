// Membaca file MHTML (halaman web tersimpan) di browser dan mengenali isinya.
// Hasil selalu ditampilkan sebagai formulir untuk diperiksa sebelum disimpan.
import { numId, iso, BULAN } from './util.js?v=5';

function bytesToLatin1(buf) {
  const u8 = new Uint8Array(buf); let s = '';
  const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return s;
}
function decodeQP(str) {
  const s = str.replace(/=\r?\n/g, '');
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
    else out.push(c.charCodeAt(0) & 0xff);
  }
  return new Uint8Array(out);
}
function decodeB64(str) {
  const bin = atob(str.replace(/\s+/g, ''));
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}

export function mhtmlToHtml(buf) {
  const raw = bytesToLatin1(buf);
  const bm = raw.match(/boundary="?([^"\r\n;]+)"?/i);
  if (!bm) throw new Error('Bukan file MHTML yang dikenali.');
  const parts = raw.split('--' + bm[1]);
  for (const part of parts) {
    const sep = part.search(/\r?\n\r?\n/);
    if (sep < 0) continue;
    const head = part.slice(0, sep), body = part.slice(sep).replace(/^\r?\n\r?\n/, '');
    if (!/content-type:\s*text\/html/i.test(head)) continue;
    const enc = (head.match(/content-transfer-encoding:\s*([\w-]+)/i) || [])[1] || '';
    const cs = (head.match(/charset="?([\w-]+)/i) || [])[1] || 'utf-8';
    let bytes;
    if (/quoted-printable/i.test(enc)) bytes = decodeQP(body);
    else if (/base64/i.test(enc)) bytes = decodeB64(body);
    else bytes = Uint8Array.from(body, c => c.charCodeAt(0) & 0xff);
    return new TextDecoder(cs).decode(bytes);
  }
  throw new Error('Bagian HTML tidak ditemukan di file ini.');
}

const BLOK = new Set(['DIV', 'P', 'BR', 'LI', 'H1', 'H2', 'H3', 'H4', 'SPAN', 'A', 'BUTTON', 'SECTION', 'TD', 'TR', 'HEADER', 'ARTICLE', 'IMG', 'LABEL']);
export function htmlToLines(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,noscript,svg,template').forEach(n => n.remove());
  const out = []; const alts = [];
  const walk = node => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) { const t = ch.nodeValue.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
      else if (ch.nodeType === 1) {
        if (BLOK.has(ch.tagName)) out.push('\n');
        if (ch.tagName === 'IMG' && ch.getAttribute('alt')) alts.push(ch.getAttribute('alt'));
        walk(ch);
        if (BLOK.has(ch.tagName)) out.push('\n');
      }
    }
  };
  walk(doc.body || doc);
  const lines = out.join(' ').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { lines, alts, title: doc.title || '' };
}

// ---------- pengenal ----------
const isNum = s => /^[\d.,]+(\s?(rb|jt|k|m))?$/i.test(s);
const isPct = s => /^[\d.,]+\s?%$/.test(s);
const idxOf = (L, labels, from = 0) => {
  const set = labels.map(x => x.toLowerCase());
  for (let i = from; i < L.length; i++) if (set.includes(L[i].toLowerCase())) return i;
  return -1;
};
function numAfter(L, labels, { pct = false, window = 4, from = 0 } = {}) {
  const i = idxOf(L, labels, from);
  if (i < 0) return null;
  for (let j = i + 1; j <= i + window && j < L.length; j++) {
    if (pct ? isPct(L[j]) : isNum(L[j])) return numId(L[j]);
  }
  return null;
}
const BLN = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, agt: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };
function tglPendekKeIso(s, refIso) {
  const m = String(s).trim().match(/^(\d{1,2})\s+([a-z]{3})/i);
  if (!m) return null;
  const mon = BLN[m[2].toLowerCase()]; if (mon === undefined) return null;
  const ref = refIso ? new Date(refIso) : new Date();
  let y = ref.getFullYear();
  if (mon > ref.getMonth() + 1) y -= 1;
  return iso(new Date(y, mon, Number(m[1])));
}

export function detectIGInsights(L, tanggalData) {
  const hasInsight = idxOf(L, ['Insight akun', 'Account insights', 'Insight']) >= 0 && idxOf(L, ['Kunjungan profil', 'Profile visits']) >= 0;
  if (!hasInsight) return null;
  const per = L.map(s => s.match(/(\d+)\s+(hari terakhir|days)/i)).find(Boolean);
  const d = {
    jenis: 'ig', tanggalData, periode: per ? Number(per[1]) : 30,
    tayangan: numAfter(L, ['Tayangan', 'Views']),
    nonPengikutPersen: numAfter(L, ['Bukan Pengikut', 'Non-followers'], { pct: true }),
    jangkauan: numAfter(L, ['Pemirsa', 'Akun yang dijangkau', 'Accounts reached', 'Jangkauan']),
    interaksi: numAfter(L, ['Interaksi', 'Interactions']),
    akunBerinteraksi: numAfter(L, ['Akun yang berinteraksi', 'Accounts engaged']),
    kunjunganProfil: numAfter(L, ['Kunjungan profil', 'Profile visits']),
    klikTautan: numAfter(L, ['Ketukan tautan eksternal', 'External link taps']),
    pengikut: null, interaksiFormat: {}, populer: [],
  };
  const tp = idxOf(L, ['Total pengikut', 'Total followers']);
  if (tp > 0) for (let j = tp - 1; j >= Math.max(0, tp - 3); j--) if (isNum(L[j])) { d.pengikut = numId(L[j]); break; }
  // format interaksi
  const fi = idxOf(L, ['Berdasarkan interaksi konten', 'By content interactions']);
  if (fi >= 0) {
    const labels = [], vals = [];
    for (let j = fi + 1; j < Math.min(L.length, fi + 12); j++) {
      if (isPct(L[j])) vals.push(numId(L[j]));
      else if (!vals.length && /^(cerita|postingan|reel|stories|posts|reels|video)$/i.test(L[j])) labels.push(L[j]);
      else if (vals.length) break;
    }
    const map = { cerita: 'story', stories: 'story', postingan: 'posting', posts: 'posting', reel: 'reels', reels: 'reels', video: 'video' };
    labels.forEach((lb, i) => { if (vals[i] != null) d.interaksiFormat[map[lb.toLowerCase()] || lb.toLowerCase()] = vals[i]; });
  }
  // konten populer berdasarkan tayangan
  const pi = idxOf(L, ['Konten populer berdasarkan tayangan', 'Top content based on views']);
  if (pi >= 0) {
    for (let j = pi + 1; j < Math.min(L.length, pi + 20); j++) {
      if (/^interaksi$|^interactions$/i.test(L[j])) break;
      if (isNum(L[j]) && L[j + 1] && /^\d{1,2}\s+[a-z]{3}/i.test(L[j + 1])) { d.populer.push({ tanggal: tglPendekKeIso(L[j + 1], tanggalData) || L[j + 1], tayangan: numId(L[j]) }); j++; }
    }
  }
  return d;
}

export function detectIGProfile(L) {
  let pengikut = null, kiriman = null;
  for (let i = 0; i < L.length; i++) {
    const s = L[i], nx = (L[i + 1] || '').toLowerCase();
    let m = s.match(/^([\d.,]+\s?(rb|jt)?)\s+(pengikut|followers)$/i); if (m && pengikut == null) pengikut = numId(m[1]);
    m = s.match(/^([\d.,]+)\s+(kiriman|posts)$/i); if (m && kiriman == null) kiriman = numId(m[1]);
    if (isNum(s) && (nx === 'pengikut' || nx === 'followers') && pengikut == null) pengikut = numId(s);
    if (isNum(s) && (nx === 'kiriman' || nx === 'posts') && kiriman == null) kiriman = numId(s);
  }
  if (pengikut == null) return null;
  return { pengikut, kiriman };
}

export function detectLynkPublic(L) {
  if (!L.some(s => /lynk/i.test(s)) || !L.some(s => /^IDR\s/i.test(s))) return null;
  const produk = [];
  for (let i = 0; i < L.length; i++) {
    if (/^IDR\s[\d.,]+$/i.test(L[i]) && i > 0 && !/^IDR\s/i.test(L[i - 1])) {
      const nama = L[i - 1];
      const harga = Number(L[i].replace(/[^0-9]/g, ''));
      let coret = null;
      if (L[i + 1] && /^IDR\s[\d.,]+$/i.test(L[i + 1])) coret = Number(L[i + 1].replace(/[^0-9]/g, ''));
      if (nama.length > 2 && !/^\[/.test(nama)) produk.push({ nama, harga, coret });
    }
  }
  return produk.length ? produk : null;
}

export function detectKaryaKarsa(L) {
  const bab = [];
  for (let i = 0; i < L.length; i++) {
    const m = L[i].match(/^(?:bab\s*(\d+)|(epilog|prolog))\s*[-–:]?\s*(.*)$/i);
    if (!m) continue;
    let dilihat = null;
    for (let j = i + 1; j < Math.min(L.length, i + 6); j++) {
      if (/^(bab\s*\d+|epilog|prolog)/i.test(L[j])) break;
      if (/^\d+$/.test(L[j]) && j > i + 1) { dilihat = Number(L[j]); break; }
    }
    const no = m[1] ? Number(m[1]) : (m[2].toLowerCase() === 'prolog' ? 0 : null);
    bab.push({ no, judul: (m[3] || m[2] || '').trim() || m[2] || '', dilihat, terjual: null });
  }
  if (!bab.length) return null;
  const maxNo = Math.max(...bab.map(b => b.no ?? 0));
  bab.forEach(b => { if (b.no === null) { b.no = maxNo + 1; b.judul = b.judul || 'Epilog'; } });
  const seen = new Map();
  for (const b of bab) if (!seen.has(b.no)) seen.set(b.no, b);
  return [...seen.values()].sort((a, b) => a.no - b.no);
}

export async function readMhtmlFile(file, tanggalData) {
  const buf = await file.arrayBuffer();
  const html = mhtmlToHtml(buf);
  const { lines, alts, title } = htmlToLines(html);
  const hasil = { title, lines: lines.length, ig: null, profil: null, lynk: null, kk: null };
  hasil.ig = detectIGInsights(lines, tanggalData);
  hasil.profil = detectIGProfile(lines);
  if (/lynk/i.test(title) || lines.some(s => /lynk\.id/i.test(s))) hasil.lynk = detectLynkPublic(lines);
  if (/karyakarsa/i.test(title) || lines.some(s => /karyakarsa/i.test(s)) || lines.some(s => /^bab\s*\d+\s*[-–]/i.test(s))) hasil.kk = detectKaryaKarsa(lines);
  hasil.alts = alts.length;
  return hasil;
}
