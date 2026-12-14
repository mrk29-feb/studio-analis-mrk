// Reels Iklan: satu reels yang menampilkan semua produk @littlefindsbylia,
// tiga versi hook untuk tiga kelompok penonton, diuji kecil 7 hari di Meta ads,
// lalu anggaran dipindah ke versi termurah. Semua isi disusun otomatis dari data dashboard.
import { getState, update } from '../store.js?v=7';
import { liniProduk, statPosting } from '../metrics.js?v=7';
import { esc, today, addDays, diffDays, fmtTgl, fmtTglPendek, fmtNum, fmtRp, copyText, toast } from '../util.js?v=7';
import { subTabs } from '../ui.js?v=7';

const AKUN = '@littlefindsbylia';
const DTK_HOOK = 3, DTK_SEG = 2.5, DTK_CTA = 3;

export const VERSI = {
  A: { nama: 'Orang tua', ikon: '👨‍👩‍👧', penonton: 'Orang tua 25–45 tahun, Indonesia. Minat: parenting, pendidikan anak, sekolah dasar.', urutan: ['game', 'lembar', 'custom', 'animasi', 'komik', 'novel', 'workshop', 'reseller'], kata: 'ANAK' },
  B: { nama: 'Pembaca novel', ikon: '📖', penonton: '18–35 tahun, Indonesia. Minat: novel, membaca, fiksi, drama.', urutan: ['novel', 'komik', 'animasi', 'game', 'lembar', 'custom', 'workshop', 'reseller'], kata: 'NOVEL' },
  C: { nama: 'Penonton cerita', ikon: '🎬', penonton: '18–34 tahun, Indonesia. Minat: komedi, animasi, hiburan.', urutan: ['animasi', 'komik', 'novel', 'game', 'lembar', 'custom', 'workshop', 'reseller'], kata: 'PAKRT' },
};
const KODE = Object.keys(VERSI);

let tab = 'A';

// ---------- keadaan ----------
function cfg() {
  const s = getState();
  s.iklan = s.iklan || {};
  const c = s.iklan;
  c.anggaran = c.anggaran ?? 25000;
  c.hari = c.hari ?? 7;
  c.mulai = c.mulai || '';
  c.hook = c.hook || {}; c.hookSendiri = c.hookSendiri || {}; c.kata = c.kata || {};
  c.seg = c.seg || {}; c.hasil = c.hasil || [];
  return c;
}
const simpan = fn => update(st => { cfg(); fn(st.iklan); });

// ---------- yang diketahui dashboard ----------
function novelStatus(n, t = today()) {
  const ada = /^\d{4}-\d{2}-\d{2}$/.test(n.tanggalAcuan || '');
  const st = n.status || 'otomatis';
  if (st === 'tamat') return { kode: 'tamat', teks: 'sudah tamat' };
  if (st === 'berjalan') return { kode: 'tayang', teks: 'sedang berjalan' };
  if (st === 'segera' || !ada) return { kode: 'segera', teks: ada && diffDays(t, n.tanggalAcuan) > 0 ? `segera, mulai ${fmtTglPendek(n.tanggalAcuan)}` : 'segera' };
  const tamat = addDays(n.tanggalAcuan, n.jumlahBab - n.babAcuan);
  if (diffDays(tamat, t) > 0) return { kode: 'tamat', teks: 'sudah tamat' };
  if (diffDays(n.tanggalAcuan, t) >= 0) return { kode: 'tayang', teks: `tayang, tamat ${fmtTglPendek(tamat)}` };
  return { kode: 'segera', teks: `mulai ${fmtTglPendek(n.tanggalAcuan)}` };
}
function novelList() {
  return (getState().config.plan?.novel || []).filter(n => (n.judul || '').trim()).map(n => ({ ...n, st: novelStatus(n) }));
}
// judul dikelompokkan per genre, urutan genre mengikuti kemunculan pertama
function novelPerGenre(nv = novelList()) {
  const g = new Map();
  for (const n of nv) { const k = (n.genre || '').trim() || 'Novel'; if (!g.has(k)) g.set(k, []); g.get(k).push(n); }
  return [...g.entries()].map(([genre, list]) => ({ genre, list }));
}
const tandaNovel = n => n.st.kode === 'segera' ? ' (segera)' : n.st.kode === 'tamat' ? ' (tamat)' : ' (berjalan)';
const genreTeks = nv => novelPerGenre(nv).map(x => x.genre.toLowerCase()).filter(x => x !== 'novel');
function produkAktif() {
  const t = today();
  return getState().kampanye.filter(k => k.produk && liniProduk(k.produk) !== 'novel' && diffDays(k.mulai, t) >= 0 && diffDays(t, k.akhir) >= 0)
    .sort((a, b) => diffDays(a.mulai, a.akhir) - diffDays(b.mulai, b.akhir));
}
function kontenTerbaik(segmen) {
  const rows = statPosting(r => r.brief.segmen === segmen).rows;
  const jangkau = r => r.m.JANGKAUAN ?? r.m.TAYANGAN ?? 0;
  return rows.sort((a, b) => jangkau(b) - jangkau(a))[0] || null;
}
function liburDekat() {
  const t = today();
  return getState().momen.find(m => /libur/i.test(m.nama) && diffDays(t, m.tanggal) >= -21 && diffDays(t, m.tanggal) <= 14) || null;
}

// segmen produk otomatis; teks dan aktif bisa diubah pengguna
function segmenOtomatis() {
  const nv = novelList();
  const nvPakai = nv;
  const nvTeks = novelPerGenre(nv).map(x => `${x.genre}: ${x.list.map(n => `${n.judul} (${n.st.teks})`).join(', ')}`).join(' · ') || 'novel byLia';
  const gratis = Math.max(...nv.filter(n => n.st.kode !== 'segera').map(n => n.gratis || 0), 0);
  const gTeks = genreTeks(nv);
  const pr = produkAktif();
  const prNama = pr.map(k => k.produk).slice(0, 2).join(' + ');
  const kom = kontenTerbaik('komik');
  return {
    novel: { nama: 'Novel byLia', teks: nvTeks, layar: gTeks.length > 1 ? `Novel byLia: ${gabung(gTeks)}` : gratis ? `Novel bersambung · bab 1–${gratis} gratis` : 'Novel bersambung byLia', studio: 'Novela Studio', ambil: `mockup sampul ${nvPakai.map(n => n.judul).join(' + ') || 'novel'} berjajar (yang belum rilis diberi pita "segera") + satu kutipan pendek dari bab 1 (tanpa bocoran)`, aktif: true },
    animasi: { nama: 'Cerita Pak RT (YouTube Shorts)', teks: 'animasi Cerita Pak RT, Kos Tanggal Tua', layar: 'Cerita Pak RT · episode baru tiap minggu', studio: 'Studio Animasi', ambil: 'cuplikan 2–3 detik paling lucu dari episode terbaru (tanpa teks bawaan)', aktif: true },
    komik: { nama: 'Komik Kos Tanggal Tua', teks: 'komik Dodo, Tata, Pipit, dan Pak RT', layar: 'Komik anak kos yang bikin "ini aku banget"', studio: 'Kos Tanggal Tua Studio', ambil: kom ? `satu panel paling ramai dari "${kom.brief.kampanye}" (${fmtTglPendek(kom.tanggal)}, jangkauan tertinggi yang tercatat)` : 'satu panel komik paling ramai yang pernah diposting', aktif: true },
    game: { nama: 'Taman Main', teks: 'permainan edukasi anak', layar: 'Permainan edukasi, langsung di HP', studio: 'Taman Main', ambil: 'rekam layar 2–3 detik saat permainan berjalan (boleh tangan anak, tanpa wajah, nama, atau suara)', aktif: true },
    lembar: { nama: 'Lembar kegiatan', teks: prNama || 'lembar kegiatan siap cetak', layar: 'Lembar kegiatan siap cetak', studio: 'Kos Tanggal Tua Studio · Pabrik Lembar', ambil: `mockup lembar ${prNama || 'yang paling laku'} (foto di meja/cetak, tanpa harga)`, aktif: true },
    custom: { nama: 'Custom nama anak', teks: 'paket lembar dengan nama anak sendiri', layar: 'Bisa pakai nama anakmu', studio: 'Pabrik Lembar · Studio Personal', ambil: 'pratinjau lembar dengan nama contoh (bukan nama anak sungguhan)', aktif: true },
    workshop: { nama: 'Workshop', teks: 'workshop', layar: 'Workshop', studio: 'Siapkan sendiri', ambil: 'foto atau poster workshop (aktifkan bila ada jadwal)', aktif: false },
    reseller: { nama: 'Paket reseller byLia', teks: 'paket reseller byLia', layar: 'Bisa dijual ulang', studio: 'Kos Tanggal Tua Studio', ambil: 'mockup bundel reseller tanpa harga', aktif: false },
  };
}
function segmen() {
  const c = cfg(), auto = segmenOtomatis();
  const out = {};
  for (const [k, v] of Object.entries(auto)) {
    const o = c.seg[k] || {};
    out[k] = { ...v, key: k, aktif: o.aktif ?? v.aktif, layar: o.layar || v.layar, ambil: o.ambil || v.ambil };
  }
  return out;
}

function hookPilihan(v) {
  const nv = novelList();
  const tamat = nv.find(n => n.st.kode === 'tamat');
  const jalan = nv.find(n => n.st.kode === 'tayang') || nv.find(n => n.st.kode === 'segera');
  const gratis = Math.max(...nv.filter(n => n.st.kode !== 'segera').map(n => n.gratis || 0), 3);
  const libur = liburDekat();
  if (v === 'A') return [
    libur ? (diffDays(today(), libur.tanggal) > 0 ? 'Libur sekolah sudah dekat. Anak mau ngapain seharian?' : 'Libur sekolah masih panjang. Anak mau ngapain seharian?') : 'Anak minta HP terus? Coba yang ini.',
    'Main di HP, tapi otaknya ikut kerja.',
    'Lembar dan permainan yang bikin anak lupa scroll.',
  ];
  if (v === 'B') {
    const bank = getState().hook.filter(h => /novel/i.test(`${h.sumber} ${h.catatan}`) && h.teks.length <= 110).map(h => h.teks);
    const gT = genreTeks(nv);
    return [
      `Bab 1–${gratis} gratis. Yakin bisa berhenti di situ?`,
      ...(gT.length > 1 ? [`${gabung(gT).replace(/^./, x => x.toUpperCase()).replace(', dan ', ', atau ').replace(' dan ', ' atau ')}? Pilih rasamu.`] : []),
      ...bank.slice(0, 1),
      tamat ? `"${tamat.judul}" sudah tamat. Bisa dibaca maraton malam ini.` : jalan ? `"${jalan.judul}": bab baru tiap hari.` : 'Novel bersambung, bab baru tiap hari.',
    ];
  }
  return [
    'Tanggal tua, saldo tinggal receh. Pak RT punya solusi (yang aneh).',
    'Penghuni kos ini mirip teman kosmu, kan?',
    'Tiap minggu ada cerita baru dari kos ini.',
  ];
}
function hookDipakai(v) {
  const c = cfg();
  if (c.hookSendiri[v]) return c.hookSendiri[v];
  const p = hookPilihan(v);
  return p[Math.min(c.hook[v] ?? 0, p.length - 1)];
}
const kataKunci = v => (cfg().kata[v] || VERSI[v].kata).toUpperCase().replace(/\s/g, '');

function penutup(v) {
  const k = kataKunci(v);
  if (v === 'A') return { layar: `Ikuti ${AKUN} · Komen ${k}`, ajak: `Komen ${k}, aku kirim daftar lengkapnya lewat DM.` };
  if (v === 'B') return { layar: `Ikuti ${AKUN} · Komen ${k}`, ajak: `Komen ${k}, aku kirim tautan bab gratisnya.` };
  return { layar: `Ikuti ${AKUN} · episode berikutnya`, ajak: `Kamu tim siapa? Komen ${k} kalau mau episode berikutnya duluan.` };
}

// ---------- susunan reels ----------
export function susun(v) {
  const sg = segmen();
  const urut = VERSI[v].urutan.map(k => sg[k]).filter(x => x.aktif);
  const shot = [];
  let t = 0;
  const add = (dtk, tampil, layar, ambil) => { shot.push({ no: shot.length + 1, dari: t, sampai: t + dtk, tampil, layar, ambil }); t += dtk; };
  const pertama = urut[0];
  add(DTK_HOOK, `Bingkai pertama langsung bergerak: ${pertama ? pertama.nama.toLowerCase() : 'potongan paling menarik'}, teks hook besar di tengah`, hookDipakai(v), pertama ? `${pertama.studio}: ${pertama.ambil}` : '-');
  for (const sgm of urut) add(DTK_SEG, sgm.nama, sgm.layar, `${sgm.studio}: ${sgm.ambil}`);
  const p = penutup(v);
  add(DTK_CTA, 'Logo/nama akun di tengah, potongan cepat semua produk di belakang', p.layar, 'Rakit sendiri dari bahan di atas');
  return { shot, total: t, urut, penutup: p };
}

function narasi(v, sz) {
  const L = [hookDipakai(v)];
  for (const s of sz.urut) L.push(s.layar + '.');
  L.push(sz.penutup.ajak);
  return L.join(' ');
}

const SEBUT = { novel: 'novel byLia', animasi: 'animasi Cerita Pak RT', komik: 'komik Kos Tanggal Tua', game: 'permainan edukasi Taman Main', lembar: 'lembar kegiatan siap cetak', custom: 'lembar dengan nama anak sendiri', workshop: 'workshop', reseller: 'paket reseller' };
const ANAK = ['game', 'lembar', 'custom'];
function gabung(arr) { return arr.length > 1 ? `${arr.slice(0, -1).join(', ')}, dan ${arr[arr.length - 1]}` : (arr[0] || ''); }

export function captionIklan(v) {
  const sz = susun(v);
  const keys = sz.urut.map(s => s.key);
  const sebut = ks => gabung(ks.map(k => SEBUT[k] || k));
  const lain = ks => keys.filter(k => !ks.includes(k));
  const nv = novelList();
  const L = [hookDipakai(v), ''];
  if (v === 'A') {
    const anak = keys.filter(k => ANAK.includes(k));
    L.push(anak.length ? `Di ${AKUN} ada ${sebut(anak)} untuk anak usia sekolah dasar.` : `Di ${AKUN} ada ${sebut(keys)}.`);
    if (anak.length && lain(ANAK).length) L.push(`Buat orang tuanya juga ada ${sebut(lain(ANAK))}.`);
  } else if (v === 'B') {
    if (nv.length) {
      L.push('Novel bersambung byLia:');
      for (const x of novelPerGenre(nv)) L.push(`${x.genre}: ${x.list.map(n => n.judul + tandaNovel(n)).join(', ')}`);
      L.push('Bab awal gratis, bab baru rutin.');
    } else L.push('Novel bersambung byLia. Bab awal gratis, bab baru rutin.');
    if (lain(['novel']).length) L.push(`Di akun yang sama ada juga ${sebut(lain(['novel']))}.`);
  } else {
    L.push('Cerita Pak RT dan anak-anak Kos Tanggal Tua, tayang tiap minggu.');
    if (lain(['animasi']).length) L.push(`Di akun yang sama ada juga ${sebut(lain(['animasi']))}.`);
  }
  const ikut = { A: 'biar nggak ketinggalan yang baru', B: 'untuk bab baru', C: 'buat episode berikutnya' }[v];
  L.push('', `Ikuti ${AKUN} ${ikut}. ${sz.penutup.ajak}`);
  return L.join('\n');
}

function paketTeks(v) {
  const c = cfg(), sz = susun(v), V = VERSI[v];
  const L = [`REELS GABUNGAN · VERSI ${v} (${V.nama.toUpperCase()})`, `Akun: ${AKUN} · durasi ±${fmtNum(sz.total, 1)} detik · format 9:16`, '', `HOOK (0–3 detik): ${hookDipakai(v)}`, '', 'DAFTAR SHOT'];
  for (const s of sz.shot) L.push(`${s.no}. ${fmtNum(s.dari, 1)}–${fmtNum(s.sampai, 1)} dtk · ${s.tampil}\n   Teks di layar: ${s.layar}\n   Ambil dari: ${s.ambil}`);
  L.push('', `NARASI / SUARA (opsional, boleh suara AI): ${narasi(v, sz)}`, '', 'MUSIK: musik bebas royalti (mis. Meta Sound Collection). Lagu berhak cipta sering membuat Reels tidak bisa di-boost.', '', 'CAPTION IKLAN:', captionIklan(v), '',
    'PENGATURAN BOOST', `- Tujuan: Kunjungan profil (sama untuk ketiga versi)`, `- Penonton (buat sendiri): ${V.penonton}`, `- Anggaran: ${fmtRp(c.anggaran)}/hari selama ${c.hari} hari`, `- Kata kunci komentar: ${kataKunci(v)}`);
  return L.join('\n');
}

function materiTeks() {
  const sg = segmen();
  const per = {};
  for (const s of Object.values(sg)) if (s.aktif) (per[s.studio] = per[s.studio] || []).push(`- ${s.nama}: ${s.ambil}`);
  const L = ['BAHAN REELS GABUNGAN (dipakai ketiga versi)', `Ukuran 9:16 (1080×1920), tanpa teks bawaan dan tanpa harga. Satu bahan per produk; badan video sama untuk versi ${KODE.join('/')}, yang beda hanya 3 detik pertama dan penutup.`, ''];
  for (const [st, arr] of Object.entries(per)) L.push(`${st.toUpperCase()}`, ...arr, '');
  return L.join('\n').trim();
}

// ---------- hasil uji ----------
function terakhir(v) {
  return cfg().hasil.filter(h => h.versi === v).sort((a, b) => a.tanggal.localeCompare(b.tanggal)).pop() || null;
}
const per = (biaya, n) => (biaya != null && n) ? biaya / n : null;

export function nilaiUji() {
  const c = cfg();
  const rows = KODE.map(v => { const h = terakhir(v); return { v, h, cpc: h ? per(h.biaya, h.klik) : null, cpf: h ? per(h.biaya, h.pengikut) : null, cpm: h ? per(h.biaya, h.tayangan) * 1000 || null : null }; });
  const lengkap = rows.filter(r => r.h && r.h.biaya);
  const hariKe = c.mulai ? diffDays(c.mulai, today()) + 1 : 0;
  let pemenang = null, ukuran = '', pesan = '';
  if (lengkap.length < KODE.length) pesan = c.mulai ? 'Isi angka ketiga versi untuk melihat versi termurah.' : '';
  else {
    const semuaIkut = lengkap.every(r => r.h.pengikut > 0);
    ukuran = semuaIkut ? 'cpf' : 'cpc';
    const urut = lengkap.filter(r => r[ukuran] != null).sort((a, b) => a[ukuran] - b[ukuran]);
    pemenang = urut[0] || null;
    const kecil = lengkap.some(r => (r.h.klik || 0) < 15);
    const label = ukuran === 'cpf' ? 'per pengikut baru' : 'per kunjungan profil';
    if (!pemenang) pesan = 'Belum ada kunjungan profil yang tercatat.';
    else if (hariKe && hariKe < c.hari) pesan = `Sementara versi ${pemenang.v} (${VERSI[pemenang.v].nama}) paling murah, ${fmtRp(Math.round(pemenang[ukuran]))} ${label}. Biarkan ketiganya jalan sampai hari ke-${c.hari} sebelum memutuskan.`;
    else if (kecil) pesan = `Versi ${pemenang.v} paling murah (${fmtRp(Math.round(pemenang[ukuran]))} ${label}), tapi ada versi dengan kurang dari 15 kunjungan profil, jadi selisihnya bisa kebetulan. Saran: ulangi 7 hari lagi dengan anggaran sama sebelum memindahkan dana.`;
    else pesan = `Pemenang: versi ${pemenang.v} (${VERSI[pemenang.v].nama}), ${fmtRp(Math.round(pemenang[ukuran]))} ${label}. Hentikan dua versi lain dan pindahkan anggarannya ke versi ${pemenang.v}.`;
  }
  return { rows, pemenang, ukuran, pesan, hariKe };
}

// baris untuk ringkasan Minggu malam
export function barisRingkasan() {
  const c = getState().iklan;
  if (!c || !c.hasil?.length) return [];
  const u = nilaiUji();
  const L = [`REELS_IKLAN: mulai ${c.mulai || '-'} | ${fmtRp(c.anggaran)}/hari per versi | ${!u.hariKe ? 'belum mulai' : u.hariKe > c.hari ? 'uji selesai' : `hari ke-${u.hariKe} dari ${c.hari}`}`];
  for (const r of u.rows) L.push(`REELS_IKLAN_VERSI: ${r.v} ${VERSI[r.v].nama} | hook "${hookDipakai(r.v)}" | data ${r.h?.tanggal || '-'} | biaya ${r.h?.biaya ?? '-'} | tayangan ${r.h?.tayangan ?? '-'} | jangkauan ${r.h?.jangkauan ?? '-'} | kunjungan profil ${r.h?.klik ?? '-'} | pengikut ${r.h?.pengikut ?? '-'} | komentar kata kunci ${r.h?.komentar ?? '-'} | per kunjungan ${r.cpc != null ? Math.round(r.cpc) : '-'} | per pengikut ${r.cpf != null ? Math.round(r.cpf) : '-'}`);
  if (u.pesan) L.push(`REELS_IKLAN_SARAN: ${u.pesan}`);
  return L;
}

function promptGeminiIklan(v, tgl) {
  return `Baca tangkapan layar statistik promosi (boost) Instagram atau Meta Ads Manager terlampir. Ini untuk Reels versi ${v}.
Aturan wajib:
1. Jangan menebak. Angka yang tidak terbaca atau tidak ada di gambar diisi "-".
2. Tulis angka polos tanpa titik ribuan (25000, bukan 25.000) dan tanpa "Rp".
3. Keluarkan HANYA blok di bawah ini di dalam satu blok kode, tanpa penjelasan apa pun.

Pemetaan label: "Dibelanjakan"/"Jumlah yang dibelanjakan"/"Spent" → BIAYA; "Tayangan"/"Impresi"/"Impressions" → TAYANGAN; "Akun yang dijangkau"/"Jangkauan"/"Reach" → JANGKAUAN; "Kunjungan profil"/"Profile visits" (bila tidak ada, "Klik tautan"/"Link clicks") → KLIK; "Pengikut"/"Follows" → PENGIKUT; jumlah komentar yang berisi kata "${kataKunci(v)}" bila terlihat → KOMENTAR.

===DATA-IKLAN v1===
TANGGAL_DATA: ${tgl}
VERSI: ${v}
BIAYA:
TAYANGAN:
JANGKAUAN:
KLIK:
PENGIKUT:
KOMENTAR:
===AKHIR-DATA===`;
}
function bacaBlokIklan(text) {
  const m = String(text || '').match(/===DATA-IKLAN[^=]*===([\s\S]*?)===AKHIR-DATA===/);
  if (!m) return null;
  const o = {};
  for (const line of m[1].split('\n')) { const mm = line.match(/^\s*([A-Z_]+):\s*(.*)$/); if (mm) o[mm[1]] = mm[2].trim(); }
  const n = x => { const s = String(x ?? '').replace(/^rp\.?/i, '').replace(/[.\s]/g, '').replace(',', '.'); if (!s || s === '-') return null; const v = Number(s); return Number.isFinite(v) ? v : null; };
  return { tanggal: /^\d{4}-\d{2}-\d{2}$/.test(o.TANGGAL_DATA || '') ? o.TANGGAL_DATA : today(), versi: String(o.VERSI || '').trim().toUpperCase(), biaya: n(o.BIAYA), tayangan: n(o.TAYANGAN), jangkauan: n(o.JANGKAUAN), klik: n(o.KLIK), pengikut: n(o.PENGIKUT), komentar: n(o.KOMENTAR) };
}

// ---------- tampilan ----------
export function render(el, ctx) {
  const c = cfg();
  const hariKe = c.mulai ? diffDays(c.mulai, today()) + 1 : 0;
  const status = !c.mulai ? 'Uji belum dimulai' : hariKe < 1 ? `Uji mulai ${fmtTgl(c.mulai)}` : hariKe <= c.hari ? `Uji berjalan: hari ke-${hariKe} dari ${c.hari}` : `Uji selesai ${fmtTgl(addDays(c.mulai, c.hari - 1))}. Isi angka akhir di bawah`;
  el.innerHTML = `<div class="sec-head"><div><h1>Reels Iklan</h1><div class="muted">Satu reels untuk semua produk, tiga hook untuk tiga kelompok penonton. Diuji kecil dari ${AKUN}, lalu anggaran dipindah ke versi termurah.</div></div>
    <span class="chip ${hariKe >= 1 && hariKe <= c.hari ? 'warn' : c.mulai ? 'ok' : 'rencana'}">${esc(status)}</span></div>
  <div class="card" id="alur"></div>
  <div class="card" style="margin-top:14px"><h3>Uji reels gabungan A/B/C (bagian dari tahap Kenal): cara pakai</h3><ol class="small" style="margin:0;padding-left:18px">
    <li><b>Ambil bahan:</b> tekan "Salin daftar bahan", ambil satu bahan dari tiap studio. Badan videonya sama untuk ketiga versi.</li>
    <li><b>Rakit tiga video:</b> buka tiap versi di bawah, salin paketnya. Yang beda hanya 3 detik pertama dan penutup.</li>
    <li><b>Boost ketiganya:</b> dari ${AKUN}, tujuan Kunjungan profil, anggaran sama, ${c.hari} hari. Kolaborator ditambahkan manual di IG.</li>
    <li><b>Minggu malam:</b> isi angka tiap versi di bagian Hasil uji. Dashboard menunjukkan versi termurah.</li></ol>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="bahan">Salin daftar bahan</button>
      <label class="small">Mulai boost <input type="date" id="mulai" value="${esc(c.mulai)}" style="width:auto"></label>
      <label class="small">Anggaran per versi/hari (Rp) <input id="ang" value="${c.anggaran}" style="width:100px"></label>
      <label class="small">Lama uji (hari) <input id="hari" value="${c.hari}" style="width:60px"></label></div>
    <p class="tiny muted" style="margin-top:6px">Total uji ${fmtRp(c.anggaran * c.hari * KODE.length)} untuk tiga versi. Iklan berbayar baru jalan setelah Anda menekan Boost di Instagram.</p></div>

  <details class="box" style="margin-top:14px"><summary>Isi reels (diisi otomatis dari data dashboard; ubah bila perlu)</summary><div id="seg" style="margin-top:10px"></div></details>

  <div style="margin-top:14px" id="vt"></div>
  <div class="card" id="vb"></div>

  <div class="card" style="margin-top:14px" id="hasil"></div>`;

  renderAlur(el.querySelector('#alur'), ctx);
  el.querySelector('#bahan').onclick = () => copyText(materiTeks());
  el.querySelector('#mulai').onchange = e => { simpan(c => { c.mulai = e.target.value; }); ctx.rerender(); };
  el.querySelector('#ang').onchange = e => { const v = Number(String(e.target.value).replace(/\D/g, '')); if (v > 0) { simpan(c => { c.anggaran = v; }); ctx.rerender(); } };
  el.querySelector('#hari').onchange = e => { const v = Number(e.target.value); if (v >= 1 && v <= 60) { simpan(c => { c.hari = v; }); ctx.rerender(); } };

  // segmen
  const sg = segmen();
  const segBox = el.querySelector('#seg');
  segBox.innerHTML = `<div class="tbl-wrap"><table class="t"><tr><th>Tampil</th><th>Produk</th><th>Teks di layar</th><th>Bahan</th></tr>${Object.values(sg).map(s => `<tr><td><input type="checkbox" data-on="${s.key}" ${s.aktif ? 'checked' : ''} style="width:auto"></td><td><b>${esc(s.nama)}</b><div class="tiny muted">${esc(s.teks)}</div></td>
    <td><input data-ly="${s.key}" value="${esc(s.layar)}"></td><td><div class="tiny muted">${esc(s.studio)}</div><input data-am="${s.key}" value="${esc(s.ambil)}"></td></tr>`).join('')}</table></div>
    <div class="row" style="margin-top:8px"><button class="btn small ghost" id="seg-reset">Kembalikan isi otomatis</button><span class="tiny muted">Novel, produk aktif, dan konten terbaik diambil dari Pengaturan dan hasil yang sudah tercatat.</span></div>`;
  segBox.querySelectorAll('[data-on]').forEach(i => i.onchange = () => { simpan(c => { c.seg[i.dataset.on] = { ...(c.seg[i.dataset.on] || {}), aktif: i.checked }; }); ctx.rerender(); });
  segBox.querySelectorAll('[data-ly]').forEach(i => i.onchange = () => { simpan(c => { c.seg[i.dataset.ly] = { ...(c.seg[i.dataset.ly] || {}), layar: i.value.trim() }; }); ctx.rerender(); });
  segBox.querySelectorAll('[data-am]').forEach(i => i.onchange = () => { simpan(c => { c.seg[i.dataset.am] = { ...(c.seg[i.dataset.am] || {}), ambil: i.value.trim() }; }); ctx.rerender(); });
  segBox.querySelector('#seg-reset').onclick = () => { simpan(c => { c.seg = {}; }); ctx.rerender(); };

  // versi
  subTabs(el.querySelector('#vt'), KODE.map(v => [v, `${VERSI[v].ikon} Versi ${v} · ${VERSI[v].nama}`]), tab, k => { tab = k; ctx.rerender(); });
  renderVersi(el.querySelector('#vb'), tab, ctx);

  renderHasil(el.querySelector('#hasil'), ctx);
}

function renderVersi(box, v, ctx) {
  const c = cfg(), V = VERSI[v], sz = susun(v), pil = hookPilihan(v);
  const dipilih = c.hookSendiri[v] ? -1 : Math.min(c.hook[v] ?? 0, pil.length - 1);
  box.innerHTML = `<div class="row between"><div><h3 style="margin:0">Versi ${v} · ${esc(V.nama)}</h3><div class="small muted">Penonton boost: ${esc(V.penonton)}</div></div>
    <button class="btn primary" id="cp">Salin paket versi ${v}</button></div>
  ${sz.total > 30 ? `<div class="note warn small" style="margin-top:8px">Durasi ±${fmtNum(sz.total, 1)} detik. Lebih dari 30 detik biasanya ditonton sampai habis lebih sedikit; matikan satu produk di "Isi reels".</div>` : ''}
  <h3 style="margin-top:14px">Hook 3 detik pertama</h3>
  <div class="stack">${pil.map((h, i) => `<label class="row small"><input type="radio" name="hk" value="${i}" ${i === dipilih ? 'checked' : ''} style="width:auto"> ${esc(h)}</label>`).join('')}
    <label class="row small"><input type="radio" name="hk" value="-1" ${dipilih === -1 ? 'checked' : ''} style="width:auto"> Tulis sendiri: <input id="hs" value="${esc(c.hookSendiri[v] || '')}" placeholder="Hook buatan sendiri" style="flex:1;min-width:200px"></label></div>
  <div class="row small" style="margin-top:8px">Kata kunci komentar <input id="kk" value="${esc(kataKunci(v))}" style="width:120px"><span class="tiny muted">beda per versi agar komentar bisa dihitung per versi</span></div>
  <h3 style="margin-top:14px">Daftar shot (±${fmtNum(sz.total, 1)} detik)</h3>
  <div class="tbl-wrap"><table class="t"><tr><th>#</th><th>Detik</th><th>Tampilan</th><th>Teks di layar</th><th>Ambil dari</th></tr>${sz.shot.map(s => `<tr><td>${s.no}</td><td class="small">${fmtNum(s.dari, 1)}–${fmtNum(s.sampai, 1)}</td><td class="small">${esc(s.tampil)}</td><td><b>${esc(s.layar)}</b></td><td class="small">${esc(s.ambil)}</td></tr>`).join('')}</table></div>
  <div class="grid g2" style="margin-top:14px"><div><h3>Narasi / suara (opsional)</h3><pre class="block">${esc(narasi(v, sz))}</pre><p class="tiny muted">Musik: pakai musik bebas royalti (mis. Meta Sound Collection). Lagu berhak cipta sering membuat Reels tidak bisa di-boost.</p></div>
    <div><h3>Caption iklan</h3><pre class="block">${esc(captionIklan(v))}</pre><div class="row" style="margin-top:6px"><button class="btn small" id="cpc">Salin caption</button></div></div></div>`;
  box.querySelector('#cp').onclick = () => copyText(paketTeks(v));
  box.querySelector('#cpc').onclick = () => copyText(captionIklan(v));
  box.querySelectorAll('input[name=hk]').forEach(r => r.onchange = () => { const i = Number(r.value); simpan(c => { if (i >= 0) { c.hook[v] = i; c.hookSendiri[v] = ''; } }); if (i >= 0) ctx.rerender(); else box.querySelector('#hs').focus(); });
  box.querySelector('#hs').onchange = e => { simpan(c => { c.hookSendiri[v] = e.target.value.trim(); }); ctx.rerender(); };
  box.querySelector('#kk').onchange = e => { simpan(c => { c.kata[v] = e.target.value.trim().toUpperCase().replace(/\s/g, ''); }); ctx.rerender(); };
}

function renderHasil(box, ctx) {
  const c = cfg(), u = nilaiUji();
  const lbl = { cpc: 'per kunjungan profil', cpf: 'per pengikut baru' };
  box.innerHTML = `<div class="row between"><div><h3 style="margin:0">Hasil uji</h3><div class="small muted">Isi angka total sejak boost dimulai (seperti yang tampil di Instagram), tiap Minggu malam.</div></div></div>
  ${u.pesan ? `<div class="note ${u.pemenang && u.hariKe >= c.hari ? 'ok' : 'info'} small" style="margin-top:10px">${esc(u.pesan)}</div>` : ''}
  <div class="tbl-wrap" style="margin-top:10px"><table class="t"><tr><th>Versi</th><th>Tanggal data</th><th class="num">Biaya (Rp)</th><th class="num">Tayangan</th><th class="num">Jangkauan</th><th class="num">Kunjungan profil</th><th class="num">Pengikut baru</th><th class="num">Komentar kata kunci</th><th class="num">Per kunjungan</th><th class="num">Per pengikut</th><th></th></tr>
  ${u.rows.map(r => `<tr ${u.pemenang?.v === r.v ? 'style="background:var(--green-soft)"' : ''}><td><b>${r.v}</b> <span class="tiny muted">${esc(VERSI[r.v].nama)}</span></td>
    <td><input type="date" data-f="tanggal" data-v="${r.v}" value="${esc(r.h?.tanggal || today())}" style="width:auto"></td>
    ${['biaya', 'tayangan', 'jangkauan', 'klik', 'pengikut', 'komentar'].map(f => `<td><input data-f="${f}" data-v="${r.v}" value="${r.h?.[f] ?? ''}" style="width:86px;text-align:right"></td>`).join('')}
    <td class="num">${r.cpc != null ? fmtRp(Math.round(r.cpc)) : '–'}</td><td class="num">${r.cpf != null ? fmtRp(Math.round(r.cpf)) : '–'}</td>
    <td><button class="btn small" data-sv="${r.v}">Simpan</button></td></tr>`).join('')}</table></div>
  ${u.ukuran ? `<p class="tiny muted">Pemenang dipilih dari biaya ${lbl[u.ukuran]}${u.ukuran === 'cpc' ? ' (dipakai karena belum semua versi mendapat pengikut baru)' : ''}.</p>` : ''}
  <details class="box" style="margin-top:10px"><summary>Baca angka dari tangkapan layar lewat Gemini</summary>
    <div class="row" style="margin-top:8px"><select id="gv" style="width:auto">${KODE.map(v => `<option value="${v}">Versi ${v} · ${esc(VERSI[v].nama)}</option>`).join('')}</select><button class="btn" id="gp">Salin prompt</button><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener">Buka Gemini ↗</a></div>
    <p class="tiny muted">Lampirkan tangkapan layar statistik promosi versi itu di Gemini, lalu tempel jawabannya di sini.</p>
    <textarea id="ga" class="mono" placeholder="===DATA-IKLAN v1===&#10;..."></textarea><div class="row" style="margin-top:6px"><button class="btn primary" id="gs">Simpan jawaban Gemini</button></div></details>
  ${c.hasil.length ? `<details class="box" style="margin-top:10px"><summary>Riwayat angka (${c.hasil.length})</summary><table class="t" style="margin-top:8px"><tr><th>Tanggal</th><th>Versi</th><th class="num">Biaya</th><th class="num">Kunjungan</th><th class="num">Pengikut</th><th></th></tr>
    ${[...c.hasil].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || a.versi.localeCompare(b.versi)).map(h => `<tr><td>${fmtTgl(h.tanggal)}</td><td>${esc(h.versi)}</td><td class="num">${fmtNum(h.biaya)}</td><td class="num">${fmtNum(h.klik)}</td><td class="num">${fmtNum(h.pengikut)}</td><td><button class="btn small ghost" data-rm="${esc(h.id)}">Hapus</button></td></tr>`).join('')}</table>
    <div class="row" style="margin-top:8px"><button class="btn small danger" id="baru">Mulai uji baru (kosongkan angka)</button></div></details>` : ''}`;

  const angka = x => { const s = String(x || '').replace(/^rp\.?/i, '').replace(/[.\s]/g, '').replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
  const simpanBaris = o => simpan(c => {
    const i = c.hasil.findIndex(h => h.versi === o.versi && h.tanggal === o.tanggal);
    const rec = { id: i >= 0 ? c.hasil[i].id : Math.random().toString(36).slice(2, 9), ...o };
    if (i >= 0) c.hasil[i] = rec; else c.hasil.push(rec);
  });
  box.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => {
    const v = b.dataset.sv, get = f => box.querySelector(`[data-f="${f}"][data-v="${v}"]`).value;
    const o = { versi: v, tanggal: get('tanggal') || today() };
    for (const f of ['biaya', 'tayangan', 'jangkauan', 'klik', 'pengikut', 'komentar']) o[f] = angka(get(f));
    if (o.biaya == null) { toast('Isi biaya dulu', 'err'); return; }
    simpanBaris(o); toast(`Angka versi ${v} disimpan`); ctx.rerender();
  });
  box.querySelector('#gp').onclick = () => copyText(promptGeminiIklan(box.querySelector('#gv').value, today()));
  box.querySelector('#gs').onclick = () => {
    const o = bacaBlokIklan(box.querySelector('#ga').value);
    if (!o) { toast('Blok DATA-IKLAN tidak ditemukan', 'err'); return; }
    if (!VERSI[o.versi]) o.versi = box.querySelector('#gv').value;
    if (o.biaya == null) { toast('Biaya tidak terbaca; isi manual di tabel', 'err'); return; }
    simpanBaris(o); toast(`Angka versi ${o.versi} disimpan`); ctx.rerender();
  };
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { simpan(c => { c.hasil = c.hasil.filter(h => h.id !== b.dataset.rm); }); ctx.rerender(); });
  box.querySelector('#baru')?.addEventListener('click', () => { if (!confirm('Kosongkan semua angka uji dan tanggal mulai? Hook dan isi reels tetap.')) return; simpan(c => { c.hasil = []; c.mulai = ''; }); ctx.rerender(); });
}

// ======================================================================
// ALUR 3 TAHAP (fase pengenalan): Kenal → Tertarik → Beli.
// Ditambahkan di atas uji reels gabungan; tidak mengubah uji yang sudah ada.
// ======================================================================
const TAHAP = {
  kenal: { no: 1, nama: 'Kenal', ikon: '👋', tujuan: 'Orang baru melihat byLia untuk pertama kali dan menonton sampai habis.' },
  tertarik: { no: 2, nama: 'Tertarik', ikon: '✨', tujuan: 'Yang sudah menonton diberi sesuatu yang gratis: bab gratis, lembar atau permainan gratis.' },
  beli: { no: 3, nama: 'Beli', ikon: '🛍️', tujuan: 'Yang sudah kenal dan pernah berinteraksi ditawari produk berbayar.' },
};
const AUD = { kenal: 'KENAL-PENONTON-50-30H', hangat: 'HANGAT-IG-30H' };
let tabAlur = null;

function cfgAlur() {
  const c = cfg();
  c.alur = c.alur || {};
  const a = c.alur;
  a.tahap = a.tahap || 'kenal';
  a.cek = a.cek || {};
  a.kenal = a.kenal || [];
  a.anggaran = { kenal: 25000, tertarik: 20000, beli: 25000, ...(a.anggaran || {}) };
  a.hari = a.hari ?? 7;
  return a;
}
const simpanAlur = fn => simpan(c => { cfgAlur(); fn(c.alur); });

function hiburanTerbaik(n = 3) {
  const rows = statPosting(r => r.brief.peran === 'hiburan' || ['komik', 'animasi'].includes(r.brief.segmen)).rows;
  const jangkau = r => r.m.JANGKAUAN ?? r.m.TAYANGAN ?? 0;
  const seen = new Set(), out = [];
  for (const r of rows.sort((a, b) => jangkau(b) - jangkau(a))) {
    const k = `${r.brief.id}|${r.tanggal}`; if (seen.has(k)) continue; seen.add(k);
    out.push({ judul: r.brief.kampanye || r.brief.tujuan || r.brief.id, tanggal: r.tanggal, jangkauan: jangkau(r), simpan: r.m.SIMPAN ?? null, bagikan: r.m.BAGIKAN ?? null });
    if (out.length >= n) break;
  }
  return out;
}

// ---------- naskah tiga postingan sematan ----------
function naskahSematan() {
  const nv = novelList();
  const gT = genreTeks(nv);
  const kwA = kataKunci('A'), kwB = kataKunci('B'), kwC = kataKunci('C');
  const pr = produkAktif();
  const gratisNv = nv.filter(n => n.st.kode !== 'segera');
  const babGratis = Math.max(...gratisNv.map(n => n.gratis || 0), 0);
  const p1 = [
    `SEMATAN 1 · "KENALAN DULU" (Reels 9:16, ±20 detik, Pak RT sebagai wajah utama)`,
    'Ini juga reels gabungan semua produk, jadi dipakai sebagai pembuka akun.',
    '',
    '0–3 dtk · Pak RT muncul di depan pintu kos, melambai ke kamera.',
    '   Teks di layar: Kenalan dulu, ya.',
    '   Suara/narasi: "Halo, saya Pak RT Kos Tanggal Tua. Selamat datang di rumah byLia."',
    '3–8 dtk · Potongan cepat animasi Cerita Pak RT + satu panel komik paling ramai.',
    '   Teks di layar: Cerita anak kos, episode baru tiap minggu',
    `8–13 dtk · Sampul novel byLia berjajar${nv.some(n => n.st.kode === 'segera') ? ' (yang belum rilis diberi pita "segera")' : ''}.`,
    `   Teks di layar: Novel byLia${gT.length ? `: ${gabung(gT)}` : ''}`,
    '13–17 dtk · Rekam layar Taman Main + lembar kegiatan di meja (tangan anak tanpa wajah).',
    '   Teks di layar: Untuk si kecil: main sambil belajar',
    '17–20 dtk · Pak RT menunjuk ke atas/samping (ke dua postingan sematan lain).',
    `   Teks di layar: Pilih pintumu · Ikuti ${AKUN}`,
    '   Suara/narasi: "Mau cerita, novel, atau mainan buat si kecil? Pilih pintumu di postingan sebelah."',
    '',
    'CAPTION:',
    `Kenalan dulu sama Pak RT 👋`,
    '',
    `${AKUN} itu rumah kecil berisi:`,
    '🏠 Cerita Pak RT & anak-anak Kos Tanggal Tua (animasi dan komik)',
    `📖 Novel byLia${gT.length ? ` (${gabung(gT)})` : ''}`,
    '🧩 Permainan dan lembar kegiatan untuk anak SD',
    '',
    `Komen ${kwC} kalau mau episode berikutnya duluan. Ikuti biar nggak ketinggalan.`,
  ];
  const p2 = [
    `SEMATAN 2 · "NOVEL BYLIA" (carousel ${nv.length + 2} slide, 4:5)`,
    '',
    `Slide 1 · Sampul semua novel berjajar. Teks: Novel byLia. Pilih rasamu.`,
    ...nv.map((n, i) => `Slide ${i + 2} · Sampul "${n.judul}" besar. Label genre: ${n.genre || 'novel'}. Pita: ${n.st.kode === 'segera' ? 'SEGERA' : n.st.kode === 'tamat' ? 'TAMAT, bisa dibaca maraton' : 'SEDANG BERJALAN'}.\n   Teks: satu kalimat premis tanpa bocoran (ambil dari Novela Studio) + satu kutipan pendek dari bab 1.`),
    `Slide ${nv.length + 2} · Teks: ${babGratis ? `Bab 1–${babGratis} gratis di KaryaKarsa.` : 'Bab awal gratis di KaryaKarsa.'} Komen ${kwB}, aku kirim tautannya.`,
    '',
    'CAPTION:',
    'Novel byLia, pilih rasamu:',
    ...novelPerGenre(nv).map(x => `${x.genre}: ${x.list.map(n => n.judul + tandaNovel(n)).join(', ')}`),
    '',
    `Bab awal gratis. Komen ${kwB}, aku kirim tautan bab gratisnya lewat DM.`,
  ];
  const anakPr = pr.map(k => k.produk).slice(0, 3);
  const p3 = [
    'SEMATAN 3 · "UNTUK SI KECIL" (carousel 5 slide, 4:5)',
    '',
    'Slide 1 · Foto lembar kegiatan di meja + HP berisi Taman Main. Teks: Untuk si kecil (usia SD).',
    'Slide 2 · Rekam layar/tangkapan Taman Main. Teks: Main di HP, tapi otaknya ikut kerja.',
    `Slide 3 · Mockup lembar kegiatan${anakPr.length ? ` (${anakPr.join(', ')})` : ''}. Teks: Lembar siap cetak, bikin anak lupa scroll.`,
    'Slide 4 · Pratinjau lembar dengan nama contoh. Teks: Bisa pakai nama anakmu sendiri.',
    `Slide 5 · Teks: Komen ${kwA}, aku kirim daftar lengkap dan yang gratis lewat DM.`,
    '',
    'CAPTION:',
    'Buat ayah dan bunda yang anaknya minta HP terus 🙂',
    `Di ${AKUN} ada permainan edukasi Taman Main, lembar kegiatan siap cetak, dan paket dengan nama anak sendiri.`,
    '',
    `Komen ${kwA}, aku kirim daftarnya lewat DM.`,
    '',
    'Catatan: tanpa wajah, nama asli, atau suara anak.',
  ];
  return { 1: p1.join('\n'), 2: p2.join('\n'), 3: p3.join('\n') };
}

// ---------- langkah tiap tahap (satu sumber untuk tampilan dan teks salinan) ----------
function langkahTahap(t) {
  const a = cfgAlur(), ang = a.anggaran[t], hari = a.hari;
  const nv = novelList();
  const gratisNv = nv.filter(n => n.st.kode !== 'segera');
  const pr = produkAktif();
  if (t === 'kenal') {
    const top = hiburanTerbaik();
    return [
      { id: 'k1', judul: 'Pasang etalase: 3 postingan sematan', isi: ['Unggah reels "Kenalan dulu" (Pak RT sebagai wajah utama). Ini reels gabungan semua produk, sematkan di posisi pertama.', 'Unggah carousel "Novel byLia" dan "Untuk si kecil", sematkan di posisi kedua dan ketiga.', 'Instagram hanya bisa menyematkan 3 postingan. Naskahnya ada di tab "Naskah sematan".'] },
      { id: 'k2', judul: 'Pilih konten hiburan terbaik untuk di-boost', isi: top.length ? ['Dari angka yang sudah tercatat, jangkauan tertinggi:', ...top.map((x, i) => `${i + 1}. ${x.judul} (${fmtTglPendek(x.tanggal)}), jangkauan ${fmtNum(x.jangkauan)}`), 'Pilih 1–2 yang paling lucu atau paling banyak disimpan dan dibagikan. Konten hiburan lebih murah ditonton orang baru daripada konten jualan.'] : ['Belum ada angka yang tercatat. Pilih 1–2 episode Cerita Pak RT atau komik Kos Tanggal Tua yang paling banyak disimpan dan dibagikan.', 'Konten hiburan lebih murah ditonton orang baru daripada konten jualan.'] },
      { id: 'k3', judul: 'Atur iklannya di Meta Ads Manager (tujuan ThruPlay)', isi: ['Boost dari aplikasi Instagram tidak punya pilihan ThruPlay, jadi pakai Meta Ads Manager (adsmanager.facebook.com) yang tersambung ke akun Instagram.', 'Buat kampanye → tujuan Interaksi (Engagement) → lokasi konversi: di iklan Anda → Tayangan video → sasaran kinerja ThruPlay.', 'Penonton: Indonesia, 18–45 tahun, tanpa minat khusus (biarkan luas). Penempatan: Instagram Reels, Feed, dan Story.', `Anggaran: ${fmtRp(ang)}/hari per konten selama ${hari} hari. Identitas: akun ${AKUN}, pakai postingan yang sudah ada.`, 'Nama menu bisa sedikit berbeda di versi Ads Manager Anda; cari kata "ThruPlay".'] },
      { id: 'k4', judul: 'Opsional: jalankan uji reels gabungan A/B/C di bawah', isi: ['Uji tiga hook di bagian bawah halaman ini tetap bisa jalan bersamaan. Tujuannya kunjungan profil, jadi hasilnya bisa dibandingkan dengan biaya per kunjungan profil di tahap ini.'] },
      { id: 'k5', judul: 'Tiap Minggu malam: catat angka di tabel Kenal', isi: ['Isi biaya, ThruPlay, kunjungan profil, dan pengikut baru dari Ads Manager. Dashboard menghitung biaya per kunjungan profil dan per pengikut baru.', 'Patokan awal: makin rendah biaya per pengikut, makin cocok kontennya untuk dikenalkan. Bandingkan antar-konten, bukan dengan angka orang lain.'] },
    ];
  }
  if (t === 'tertarik') {
    const babList = gratisNv.map(n => `Bab 1–${n.gratis || 3} "${n.judul}" gratis di KaryaKarsa${n.tautan ? ` (${n.tautan})` : ''}`);
    return [
      { id: 't1', judul: `Buat pemirsa khusus: penonton 50% (${AUD.kenal})`, isi: ['1. Buka Meta Ads Manager → menu Pemirsa (Audiences).', '2. Buat pemirsa → Pemirsa khusus (Custom audience).', '3. Sumber: Video.', '4. Interaksi: orang yang menonton minimal 50% video Anda.', `5. Pilih video: ganti sumber ke akun Instagram ${AKUN}, centang reels "Kenalan dulu" dan konten hiburan yang di-boost di tahap Kenal.`, '6. Retensi: 30 hari.', `7. Nama pemirsa: ${AUD.kenal}. Simpan.`, '8. Tunggu sekitar 1 jam sampai ukurannya tampil. Lanjut ke langkah berikut bila sudah sekitar 1.000 orang atau lebih; di bawah itu iklan sering tidak stabil.'] },
      { id: 't2', judul: 'Siapkan tawaran gratis', isi: [...(babList.length ? babList : ['Bab awal novel yang sudah rilis, gratis di KaryaKarsa.']), 'Untuk orang tua: satu lembar kegiatan gratis atau satu permainan Taman Main yang memang gratis.', 'Tawaran gratis bukan diskon. Tujuannya orang mencoba dulu.'] },
      { id: 't3', judul: 'Buat 2 iklan untuk pemirsa itu', isi: [`Iklan novel: reels atau carousel kutipan bab 1 (tanpa bocoran). Ajakan: "Bab awal gratis. Komen ${kataKunci('B')}, aku kirim tautannya."`, `Iklan si kecil: rekam layar Taman Main atau lembar gratis. Ajakan: "Ada yang gratis buat si kecil. Komen ${kataKunci('A')}."`, `Di Ads Manager: tujuan Lalu lintas (Traffic) ke tautan tawaran gratis, atau Interaksi bila memakai komentar. Penonton: pilih pemirsa khusus ${AUD.kenal}, umur dan minat dibiarkan terbuka.`, `Anggaran: ${fmtRp(ang)}/hari per iklan selama ${hari} hari.`] },
      { id: 't4', judul: 'Catat hasilnya', isi: ['Klik tautan, komentar kata kunci, dan pembaca bab 1 di KaryaKarsa (tab Data).', 'Bila pembaca turun tajam dari bab 1 ke bab 2, perbaiki pembuka bab 1 sebelum menambah anggaran.'] },
    ];
  }
  const jual = [
    ...pr.slice(0, 3).map(k => `${k.produk}${k.harga ? ` (${k.harga})` : ''}${k.tautan ? '' : ', tautan belum diisi di Pengaturan'}`),
    ...nv.filter(n => n.st.kode === 'tamat').map(n => `Novel "${n.judul}" utuh di KaryaKarsa, dan di Google Play Books bila sudah terbit lewat LARAYA`),
    'Paket custom nama anak',
  ];
  return [
    { id: 'b1', judul: `Buat pemirsa khusus: yang pernah berinteraksi (${AUD.hangat})`, isi: ['1. Ads Manager → Pemirsa → Buat pemirsa → Pemirsa khusus.', '2. Sumber: Akun Instagram.', `3. Pilih ${AKUN} → "Semua orang yang berinteraksi dengan akun profesional ini".`, '4. Retensi: 30 hari.', `5. Nama: ${AUD.hangat}. Simpan.`] },
    { id: 'b2', judul: 'Pilih produk berbayar yang ditawarkan', isi: ['Dari data dashboard:', ...jual.map(x => `- ${x}`), 'Pilih satu untuk orang tua dan satu untuk pembaca novel. Jangan tawarkan semuanya sekaligus.'] },
    { id: 'b3', judul: 'Buat iklan jualan untuk pemirsa hangat', isi: [`Penonton: ${AUD.hangat} ditambah ${AUD.kenal}. Umur dan minat dibiarkan terbuka.`, 'Tujuan: Lalu lintas (Traffic) ke lynk atau KaryaKarsa.', 'Isi: tunjukkan produknya langsung (hasil jadi, cara pakai, harga), karena penontonnya sudah kenal byLia.', `Anggaran: ${fmtRp(ang)}/hari selama ${hari} hari.`] },
    { id: 'b4', judul: 'Ukur dan putuskan', isi: ['Hitung biaya iklan dibagi jumlah penjualan dari lynk dan KaryaKarsa pada minggu yang sama.', 'Bila biaya per penjualan lebih besar dari untung per produk, hentikan iklan itu dan kembali perbanyak tahap Kenal dengan konten hiburan baru.', 'Siklus diulang tiap minggu: konten hiburan baru masuk Kenal, penontonnya masuk Tertarik, yang berinteraksi masuk Beli.'] },
  ];
}
const SYARAT = {
  kenal: 'Lanjut ke Tertarik bila iklan Kenal sudah jalan sekitar 7 hari dan pemirsa penonton 50% sudah sekitar 1.000 orang.',
  tertarik: 'Lanjut ke Beli bila sudah ada orang yang mengambil tawaran gratis (komentar kata kunci, klik, atau pembaca bab gratis) dan pemirsa interaksi sekitar 300 orang atau lebih.',
  beli: 'Tahap Kenal tetap jalan terus dengan anggaran kecil, supaya selalu ada orang baru yang masuk ke Tertarik dan Beli.',
};

function teksTahap(t) {
  const T = TAHAP[t];
  const L = [`TAHAP ${T.no} · ${T.nama.toUpperCase()}`, T.tujuan, ''];
  langkahTahap(t).forEach((s, i) => { L.push(`${i + 1}. ${s.judul}`); for (const x of s.isi) L.push(`   ${x}`); L.push(''); });
  L.push(SYARAT[t]);
  return L.join('\n');
}

function renderAlur(box, ctx) {
  const a = cfgAlur();
  const t = tabAlur || a.tahap;
  const total = (a.anggaran.kenal + a.anggaran.tertarik + a.anggaran.beli) * a.hari;
  box.innerHTML = `<div class="row between"><div><h3 style="margin:0">Alur pengenalan 3 tahap</h3><div class="small muted">Produk byLia belum dikenal, jadi iklan dimulai dari hiburan (Kenal), lalu tawaran gratis (Tertarik), baru jualan (Beli). Ikuti langkahnya dan centang yang sudah selesai.</div></div>
    <span class="chip warn">Tahap Anda: ${TAHAP[a.tahap].ikon} ${esc(TAHAP[a.tahap].nama)}</span></div>
  <div id="alur-tab" style="margin-top:10px"></div><div id="alur-isi"></div>`;
  subTabs(box.querySelector('#alur-tab'), [...Object.entries(TAHAP).map(([k, v]) => [k, `${v.ikon} ${v.no}. ${v.nama}${k === a.tahap ? ' •' : ''}`]), ['sematan', '📌 Naskah sematan']], t, k => { tabAlur = k; ctx.rerender(); });
  const isi = box.querySelector('#alur-isi');
  if (t === 'sematan') {
    const n = naskahSematan();
    isi.innerHTML = `<p class="small muted">Tiga postingan yang disematkan di profil ${AKUN}. Orang yang datang dari iklan langsung melihat tiga pintu: cerita, novel, dan untuk si kecil.</p>
      ${[1, 2, 3].map(i => `<details class="box" style="margin-top:8px" ${i === 1 ? 'open' : ''}><summary>${esc(n[i].split('\n')[0])}</summary><pre class="block" style="margin-top:8px">${esc(n[i])}</pre><div class="row" style="margin-top:6px"><button class="btn small" data-sm="${i}">Salin naskah ${i}</button></div></details>`).join('')}`;
    isi.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => copyText(n[b.dataset.sm]));
    return;
  }
  const L = langkahTahap(t);
  const selesai = L.filter(s => a.cek[s.id]).length;
  isi.innerHTML = `<p class="small" style="margin:8px 0"><b>${esc(TAHAP[t].tujuan)}</b> <span class="muted">${selesai}/${L.length} langkah selesai</span></p>
    <div class="stack">${L.map((s, i) => `<div class="box" style="border:1px solid var(--line);border-radius:10px;padding:8px 12px${a.cek[s.id] ? ';background:var(--green-soft)' : ''}">
      <label class="row" style="font-weight:600"><input type="checkbox" data-ck="${s.id}" ${a.cek[s.id] ? 'checked' : ''} style="width:auto"> ${i + 1}. ${esc(s.judul)}</label>
      <ul class="small" style="margin:4px 0 0;padding-left:26px">${s.isi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
    <div class="note info small" style="margin-top:10px">${esc(SYARAT[t])}</div>
    <div class="row" style="margin-top:10px"><button class="btn primary" id="al-cp">Salin langkah tahap ini</button>
      ${t !== a.tahap ? `<button class="btn" id="al-set">Tandai sebagai tahap saya sekarang</button>` : ''}
      <label class="small">Anggaran/hari (Rp) <input id="al-ang" value="${a.anggaran[t]}" style="width:100px"></label>
      <label class="small">Lama (hari) <input id="al-hari" value="${a.hari}" style="width:60px"></label></div>
    <p class="tiny muted" style="margin-top:6px">Bila ketiga tahap jalan bersamaan: ${fmtRp(total)} untuk ${a.hari} hari (Kenal dan Beli per konten/iklan). Iklan berbayar baru jalan setelah Anda menekan Publikasikan di Ads Manager.</p>
    ${t === 'kenal' ? '<div id="al-kenal" style="margin-top:12px"></div>' : ''}`;
  isi.querySelectorAll('[data-ck]').forEach(i => i.onchange = () => { simpanAlur(a => { a.cek[i.dataset.ck] = i.checked; }); ctx.rerender(); });
  isi.querySelector('#al-cp').onclick = () => copyText(teksTahap(t));
  const set = isi.querySelector('#al-set'); if (set) set.onclick = () => { simpanAlur(a => { a.tahap = t; }); toast(`Tahap sekarang: ${TAHAP[t].nama}`); ctx.rerender(); };
  isi.querySelector('#al-ang').onchange = e => { const v = Number(String(e.target.value).replace(/\D/g, '')); if (v > 0) { simpanAlur(a => { a.anggaran[t] = v; }); ctx.rerender(); } };
  isi.querySelector('#al-hari').onchange = e => { const v = Number(e.target.value); if (v >= 1 && v <= 60) { simpanAlur(a => { a.hari = v; }); ctx.rerender(); } };
  if (t === 'kenal') renderKenal(isi.querySelector('#al-kenal'), ctx);
}

function renderKenal(box, ctx) {
  const a = cfgAlur();
  const rows = [...a.kenal].sort((x, y) => y.tanggal.localeCompare(x.tanggal));
  const sel = (x, n) => (x.biaya != null && n) ? fmtRp(Math.round(x.biaya / n)) : '–';
  box.innerHTML = `<h3>Tabel Kenal (angka total sejak iklan mulai, per konten)</h3>
    <div class="tbl-wrap"><table class="t"><tr><th>Tanggal data</th><th>Konten</th><th class="num">Biaya (Rp)</th><th class="num">ThruPlay</th><th class="num">Kunjungan profil</th><th class="num">Pengikut baru</th><th class="num">Per ThruPlay</th><th class="num">Per kunjungan</th><th class="num">Per pengikut</th><th></th></tr>
    <tr><td><input type="date" id="kn-tgl" value="${today()}" style="width:auto"></td><td><input id="kn-kt" placeholder="mis. Pak RT eps 4" style="min-width:140px"></td>
      ${['biaya', 'thruplay', 'klik', 'pengikut'].map(f => `<td><input id="kn-${f}" style="width:86px;text-align:right"></td>`).join('')}<td colspan="3"></td><td><button class="btn small" id="kn-sv">Simpan</button></td></tr>
    ${rows.map(x => `<tr><td>${fmtTgl(x.tanggal)}</td><td>${esc(x.konten)}</td><td class="num">${fmtNum(x.biaya)}</td><td class="num">${fmtNum(x.thruplay)}</td><td class="num">${fmtNum(x.klik)}</td><td class="num">${fmtNum(x.pengikut)}</td>
      <td class="num">${sel(x, x.thruplay)}</td><td class="num">${sel(x, x.klik)}</td><td class="num">${sel(x, x.pengikut)}</td><td><button class="btn small ghost" data-kr="${esc(x.id)}">Hapus</button></td></tr>`).join('')}</table></div>
    ${rows.length > 1 ? `<p class="tiny muted">Konten dengan biaya per pengikut paling rendah layak dilanjutkan di minggu berikutnya; yang paling mahal diganti konten hiburan baru.</p>` : ''}`;
  const angka = x => { const s = String(x || '').replace(/^rp\.?/i, '').replace(/[.\s]/g, '').replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
  box.querySelector('#kn-sv').onclick = () => {
    const g = id => box.querySelector(id).value;
    const o = { id: Math.random().toString(36).slice(2, 9), tanggal: g('#kn-tgl') || today(), konten: g('#kn-kt').trim() || 'Konten hiburan' };
    for (const f of ['biaya', 'thruplay', 'klik', 'pengikut']) o[f] = angka(g(`#kn-${f}`));
    if (o.biaya == null) { toast('Isi biaya dulu', 'err'); return; }
    simpanAlur(a => { const i = a.kenal.findIndex(x => x.tanggal === o.tanggal && x.konten.toLowerCase() === o.konten.toLowerCase()); if (i >= 0) { o.id = a.kenal[i].id; a.kenal[i] = o; } else a.kenal.push(o); });
    toast('Angka Kenal disimpan'); ctx.rerender();
  };
  box.querySelectorAll('[data-kr]').forEach(b => b.onclick = () => { simpanAlur(a => { a.kenal = a.kenal.filter(x => x.id !== b.dataset.kr); }); ctx.rerender(); });
}
