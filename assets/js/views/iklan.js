// Reels Iklan: satu reels yang menampilkan semua produk @littlefindsbylia,
// tiga versi hook untuk tiga kelompok penonton, diuji kecil 7 hari di Meta ads,
// lalu anggaran dipindah ke versi termurah. Semua isi disusun otomatis dari data dashboard.
import { getState, update } from '../store.js?v=6';
import { liniProduk, statPosting } from '../metrics.js?v=6';
import { esc, today, addDays, diffDays, fmtTgl, fmtTglPendek, fmtNum, fmtRp, copyText, toast } from '../util.js?v=6';
import { subTabs } from '../ui.js?v=6';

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
  const tamat = addDays(n.tanggalAcuan, n.jumlahBab - n.babAcuan);
  if (diffDays(tamat, t) > 0) return { kode: 'tamat', teks: 'sudah tamat' };
  if (diffDays(n.tanggalAcuan, t) >= 0) return { kode: 'tayang', teks: `tayang, tamat ${fmtTglPendek(tamat)}` };
  return { kode: 'segera', teks: `mulai ${fmtTglPendek(n.tanggalAcuan)}` };
}
function novelList() {
  return (getState().config.plan?.novel || []).map(n => ({ ...n, st: novelStatus(n) }));
}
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
  const nvPakai = nv.filter(n => n.st.kode !== 'segera' || diffDays(today(), n.tanggalAcuan) <= 21);
  const nvTeks = nvPakai.map(n => `${n.judul} (${n.st.teks})`).join(' · ') || 'novel byLia';
  const gratis = Math.max(...nvPakai.map(n => n.gratis || 0), 0);
  const pr = produkAktif();
  const prNama = pr.map(k => k.produk).slice(0, 2).join(' + ');
  const kom = kontenTerbaik('komik');
  return {
    novel: { nama: 'Novel byLia', teks: nvTeks, layar: gratis ? `Novel bersambung · bab 1–${gratis} gratis` : 'Novel bersambung byLia', studio: 'Novela Studio', ambil: `mockup sampul ${nvPakai.map(n => n.judul).join(' + ') || 'novel'} + satu kutipan pendek dari bab 1 (tanpa bocoran)`, aktif: true },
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
  const gratis = Math.max(...nv.map(n => n.gratis || 0), 3);
  const libur = liburDekat();
  if (v === 'A') return [
    libur ? (diffDays(today(), libur.tanggal) > 0 ? 'Libur sekolah sudah dekat. Anak mau ngapain seharian?' : 'Libur sekolah masih panjang. Anak mau ngapain seharian?') : 'Anak minta HP terus? Coba yang ini.',
    'Main di HP, tapi otaknya ikut kerja.',
    'Lembar dan permainan yang bikin anak lupa scroll.',
  ];
  if (v === 'B') {
    const bank = getState().hook.filter(h => /novel/i.test(`${h.sumber} ${h.catatan}`) && h.teks.length <= 110).map(h => h.teks);
    return [
      `Bab 1–${gratis} gratis. Yakin bisa berhenti di situ?`,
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
  const nv = novelList().filter(n => n.st.kode !== 'segera');
  const L = [hookDipakai(v), ''];
  if (v === 'A') {
    const anak = keys.filter(k => ANAK.includes(k));
    L.push(anak.length ? `Di ${AKUN} ada ${sebut(anak)} untuk anak usia sekolah dasar.` : `Di ${AKUN} ada ${sebut(keys)}.`);
    if (anak.length && lain(ANAK).length) L.push(`Buat orang tuanya juga ada ${sebut(lain(ANAK))}.`);
  } else if (v === 'B') {
    L.push(`Novel bersambung byLia${nv.length ? `: ${nv.map(n => n.judul).join(', ')}` : ''}. Bab awal gratis, bab baru rutin.`);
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
  <div class="card"><h3>Cara pakai</h3><ol class="small" style="margin:0;padding-left:18px">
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
