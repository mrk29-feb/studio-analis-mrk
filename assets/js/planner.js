// Penyusun rencana otomatis: dari ritme, keadaan novel, kampanye, momen, dan rencana mingguan Ruang Analis.
// Setiap kartu menghasilkan brief lengkap yang lolos pemeriksaan studio. Pengguna tidak mengisi kolom teknis.
import { getState, update, idNum, idBase, laneOf } from './store.js?v=7';
import { addDays, diffDays, weekdayIdx, mondayOf, today, fmtTglPendek, HARI } from './util.js?v=7';
import { briefToText, validateBrief } from './blocks.js?v=7';
import { liniProduk } from './metrics.js?v=7';

export const LANE = { A: '15.00–18.00', B: '19.00–21.00', C: '19.00–21.00', T: '-' };
const STUDIO = { kos: 'Kos Tanggal Tua Studio', novela: 'Novela Studio', video: 'Rekam sendiri (tanpa studio)', tugas: 'Tugas' };

const TEMA_KOS = [
  ['Dodo kalap diskon tengah malam, Tata cuma geleng-geleng', 'Jam 00.01: Dodo vs keranjang belanja'],
  ['Tata mencatat pengeluaran, Dodo baru sadar uangnya ke mana', 'Uang Dodo ke mana aja? Tata punya catatannya'],
  ['Bu Tagih datang tepat saat saldo Dodo nol', 'Saldo nol, lalu pintu kos diketuk…'],
  ['Trik hemat listrik ala Pak Irit yang malah bikin repot', 'Trik hemat Pak Irit: berhasil atau bencana?'],
  ['Belanja online: ekspektasi vs kenyataan versi anak kos', 'Pesan online: ekspektasi vs kenyataan'],
  ['Paket datang terus, uang makan menghilang', 'Paket datang terus, uang makan pamit'],
  ['Drama patungan galon anak kos', 'Galon habis. Siapa yang bayar?'],
  ['Notifikasi gajian masuk, daftar cicilan sudah menunggu', 'Gajian masuk… tiga menit kemudian'],
];
const SAPA = p => (p === 'Dodo' ? 'Om Dodo' : 'Kak Tata');
const HOOK_PIPIT = [
  p => `Pipit: "${SAPA(p)}, ini gampang kok!" Lima detik kemudian…`,
  () => 'Soal anak 8 tahun vs orang dewasa: siapa menang?',
  p => `${p} yakin bisa. Pipit cuma senyum.`,
  () => 'Tantangan Pipit hari ini: kamu berani coba?',
  p => `"${SAPA(p)} kan udah gede… coba yang ini, dong."`,
];
const HOOK_CUPLIKAN = ['Yang kalah sama anak 8 tahun, angkat tangan', 'Dodo menyerah di detik kelima…', 'Kamu bisa lebih cepat dari Pipit?', 'Tebak: berhasil atau nggak?'];
const HOOK_TRAILER = ['Tata ketahuan apa?!', 'Dodo nguping, salah paham total', 'Kenapa Tata pucat membaca halaman ini?', 'Rahasia di balik toko ini bikin Dodo merinding'];
const pilihDari = (arr, d) => arr[Math.abs(diffDays('2026-01-01', d)) % arr.length];

// ---------- novel ----------
// hanya novel bertanggal yang masuk rencana harian; judul "segera" tanpa tanggal tetap ikut di Reels Iklan
export function novelTerjadwal() {
  return (getState().config.plan?.novel || []).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n.tanggalAcuan || ''));
}
function novelPada(d) {
  const N = novelTerjadwal();
  const bab = n => n.babAcuan + diffDays(n.tanggalAcuan, d);
  for (const n of N) {
    if (diffDays(n.tanggalAcuan, d) < 0) continue;
    const b = bab(n);
    if (b <= n.jumlahBab) return { n, jenis: diffDays(n.tanggalAcuan, d) === 0 && n.babAcuan <= n.gratis ? 'luncur' : 'bab', bab: b };
  }
  for (let i = 0; i < N.length; i++) {
    const n = N[i];
    const tamat = addDays(n.tanggalAcuan, n.jumlahBab - n.babAcuan);
    if (diffDays(tamat, d) === 1) return { n, jenis: 'tamat', bab: n.jumlahBab, berikut: N[i + 1] };
  }
  for (const n of N) { const h = diffDays(d, n.tanggalAcuan); if (h >= 1 && h <= 3) return { n, jenis: 'teaser', h }; }
  return null;
}
export function novelAktifPada(d) {
  const x = novelPada(d);
  if (x && x.jenis !== 'teaser') return x.n;
  const N = novelTerjadwal();
  return N.find(n => diffDays(n.tanggalAcuan, addDays(d, 7)) >= 0 && diffDays(d, addDays(n.tanggalAcuan, n.jumlahBab)) >= 0) || null;
}

// ---------- kampanye produk ----------
function kampanyeProduk(d, sisi = 'pipit') {
  // kampanye pendek (momen) berhenti dipromosikan sehari sebelum harinya
  const akhirEfektif = k => diffDays(k.mulai, k.akhir) <= 10 ? addDays(k.akhir, -1) : k.akhir;
  const ks = getState().kampanye.filter(k => k.produk && (k.sisi === sisi || k.sisi === 'semua') && liniProduk(k.produk) !== 'novel' && diffDays(k.mulai, d) >= 0 && diffDays(d, akhirEfektif(k)) >= 0);
  return ks.sort((a, b) => diffDays(a.mulai, a.akhir) - diffDays(b.mulai, b.akhir))[0] || null;
}
function momenDekat(d, sisi) {
  return getState().momen.filter(m => (m.sisi === sisi || m.sisi === 'semua') && diffDays(d, m.tanggal) >= -1 && diffDays(d, m.tanggal) <= 2 && !/Awal bulan|Mulai tanggal tua|Gajian|kembar/i.test(m.nama))
    .sort((a, b) => Math.abs(diffDays(d, a.tanggal)) - Math.abs(diffDays(d, b.tanggal)))[0] || null;
}

function saluranNote(format) {
  const sal = getState().config.plan?.saluran || {};
  const n = [];
  if (/reels/.test(format)) { if (sal.tiktok) n.push('Unggah video yang sama ke TikTok.'); if (sal.facebook) n.push('Bagikan juga ke Facebook Pro.'); }
  return n;
}

const baseBrief = (o) => ({ id: 'BARU', tanggal: today(), segmen: 'komik', peran: 'jembatan', sisi: '', kampanye: '', tujuan: '', produk: null, tampilkan: '', novel: null, novelId: '', statusNovel: '', babSumber: '', batasBab: '', pola: '', format: '', episode: [], cta: '', kataKunci: '', kodePromo: '', caraAjakan: '', jam: '', ukur: '', hindari: '', sumberTrailer: '', ...o });
const UKUR = { hiburan: 'bagikan; simpan; pengikut_baru; jangkauan', jembatan: 'tayangan; komentar_kata_kunci; klik_tautan; penjualan', jualan: 'klik_tautan; penjualan; pembaca_per_bab' };
const statusNovel = (n, d) => diffDays(n.tanggalAcuan, d) >= 0 ? 'tayang' : 'siap';

// ---------- pembuat kartu per jenis ----------
function kartuNovel(d) {
  const x = novelPada(d);
  if (!x) return null;
  const { n } = x;
  const kw = n.novelId;
  const nv = { judul: n.judul, platform: 'KaryaKarsa', tautan: n.tautan || '' };
  let judul, isi, peran, cta, babS, hook;
  if (x.jenis === 'luncur') { judul = `Peluncuran ${n.judul}: bab 1–${n.babAcuan} gratis`; isi = `Rilis bab 1–${n.babAcuan} gratis; Story + Threads peluncuran dengan pertanyaan dari bab 1`; peran = 'jembatan'; cta = `Bab 1–${n.babAcuan} gratis. Komen ${kw}, aku kirim tautannya.`; babS = `1-${n.babAcuan}`; hook = 'Pertanyaan dari bab 1 yang terjawab di bab 2'; }
  else if (x.jenis === 'bab') { judul = `Bab ${x.bab} ${n.judul}`; isi = `Rilis bab ${x.bab} di KaryaKarsa + Story + Threads berisi kutipan cliffhanger bab ${x.bab}`; peran = x.bab <= n.gratis ? 'jembatan' : 'jualan'; cta = `Bab ${x.bab} sudah tayang. Komen ${kw} untuk tautannya.`; babS = String(x.bab); hook = x.bab === n.jumlahBab ? 'TAMAT.' : x.bab === n.jumlahBab - 1 ? 'Besok bab terakhir.' : `Kutipan cliffhanger bab ${x.bab}`; }
  else if (x.jenis === 'tamat') { judul = `${n.judul} sudah tamat`; isi = `Story + Threads: sudah tamat, bisa dibaca maraton; sorot di highlight${x.berikut ? `; sebut ${x.berikut.judul} mulai ${fmtTglPendek(x.berikut.tanggalAcuan)}` : ''}`; peran = 'jualan'; cta = `Sudah tamat. Komen ${kw} untuk tautannya.`; babS = `1-${n.jumlahBab}`; hook = 'Sudah tamat, bisa dibaca maraton.'; }
  else { judul = `Segera: ${n.judul} (H-${x.h})`; isi = `Story + Threads hitung mundur peluncuran ${fmtTglPendek(n.tanggalAcuan)}; kutipan pendek dari bab 1`; peran = 'jembatan'; cta = `Mulai ${fmtTglPendek(n.tanggalAcuan)}, bab 1–${n.gratis} gratis. Komen ${kw} untuk diingatkan.`; babS = '1'; hook = `${x.h} hari lagi.`; }
  const batas = String(babS).split('-').pop();
  const brief = baseBrief({ segmen: 'novel', peran, sisi: 'kos', kampanye: `Novel ${n.judul}`, tujuan: judul, novel: nv, novelId: kw, statusNovel: statusNovel(n, d), babSumber: babS, batasBab: batas, format: 'story; threads',
    episode: [{ no: '1', tanggal: d, hook, isi, format: '' }], cta, kataKunci: kw, kodePromo: '', caraAjakan: 'dm', jam: LANE.C, ukur: UKUR[peran], hindari: `kutipan dari bab setelah bab ${batas}` });
  return { jenis: 'novel', lane: 'C', studio: 'novela', judul, isi, format: 'story; threads', brief };
}

function kartuPipit(d, label) {
  const k = kampanyeProduk(d);
  if (!k) return { jenis: 'pipit', lane: 'A', studio: 'kos', judul: 'Carousel Pipit (belum ada produk kampanye)', isi: 'Tambahkan produk yang sedang dipromosikan di Pengaturan.', format: 'carousel', kosong: true };
  const ep = hitungEpisode(k, d);
  const pemain = ep % 2 ? 'Dodo' : 'Tata';
  const isi = `Pipit menantang ${pemain} dengan satu soal dari ${k.produk}; ${pemain} kewalahan dengan lucu; slide akhir menampilkan soal asli dan mengajak pembaca menjawab`;
  const brief = baseBrief({ segmen: 'komik', peran: 'jembatan', sisi: 'pipit', kampanye: k.nama, tujuan: `Memperkenalkan ${k.produk} lewat tantangan Pipit (episode ${ep}).`, produk: { nama: k.produk, harga: k.harga || '', tautan: k.tautan || '' },
    tampilkan: `satu soal/halaman dari ${k.produk}`, pola: 'P-01 Produk sebagai tantangan', format: 'carousel', episode: [{ no: String(ep), tanggal: d, hook: pilihDari(HOOK_PIPIT, d)(pemain), isi, format: 'carousel' }],
    cta: `Bisa jawab? Tulis di komentar. Komen ${k.kataKunci || 'KODE'}, aku kirim lembar lengkapnya.`, kataKunci: k.kataKunci || '', kodePromo: k.kodePromo || '', caraAjakan: 'dm', jam: LANE.A, ukur: UKUR.jembatan, hindari: 'menampilkan kunci jawaban; CTA "link di bio" umum' });
  return { jenis: 'pipit', lane: 'A', studio: 'kos', judul: `Carousel tantangan Pipit · ${k.produk}`, isi, format: 'carousel', brief };
}
function hitungEpisode(k, d) {
  const s = getState();
  const mode = s.config.ritmeMode || 'penuh';
  const slots = s.config.ritme.filter(r => (mode === 'penuh' || r.minimum) && /Carousel Pipit/i.test(r.label));
  let n = 0;
  for (let x = k.mulai; diffDays(x, d) >= 0; x = addDays(x, 1)) n += slots.filter(r => r.hari === weekdayIdx(x)).length;
  return Math.max(1, n);
}

function kartuHiburan(d) {
  const m = momenDekat(d, 'kos');
  const pil = pilihDari(TEMA_KOS, d);
  const tema = m ? `${m.nama}${m.ide ? ': ' + m.ide : ''}` : pil[0];
  const hookH = m ? (m.ide || `${m.nama} versi anak kos`) : pil[1];
  const isi = `${tema}. Situasi relatable anak kos, tanpa produk; tutup dengan "Kamu tim siapa?" atau ajakan menandai teman`;
  const brief = baseBrief({ segmen: 'komik', peran: 'hiburan', sisi: 'kos', kampanye: m ? m.nama : 'Hiburan Tanggal Tua', tujuan: 'Menjangkau dewasa muda yang belum mengikuti akun.', pola: 'P-03 Tanggal tua relatable', format: 'reels',
    episode: [{ no: '1', tanggal: d, hook: hookH, isi, format: 'reels' }], cta: 'Tag temanmu yang kayak Dodo. / Kamu tim siapa?', kataKunci: '', kodePromo: '', caraAjakan: '', jam: LANE.B, ukur: UKUR.hiburan, hindari: 'menyisipkan produk; merek nyata' });
  return { jenis: 'hiburan', lane: 'B', studio: 'kos', judul: `Reels hiburan · ${tema.split(':')[0]}`, isi, format: 'reels', brief };
}

function kartuCuplikan(d, lane, sumber) {
  const ref = sumber;
  const judulRef = ref ? (ref.brief?.produk?.nama ? `carousel ${ref.brief.produk.nama}` : ref.brief?.novel?.judul ? `trailer ${ref.brief.novel.judul}` : ref.judul) : 'carousel terakhir';
  const isi = `Rakit Reels cuplikan (15–20 detik) dari ${judulRef} di dashboard komik, tanpa gambar baru. Hook teks, sampul, dan penutup wajib beda dari carousel; penutup: "versi lengkapnya ada di postingan"`;
  const b = ref?.brief ? JSON.parse(JSON.stringify(ref.brief)) : baseBrief({ segmen: 'komik', peran: 'jembatan', sisi: lane === 'A' ? 'pipit' : 'kos' });
  b.id = 'BARU'; b.format = 'reels'; b.tujuan = `Reels cuplikan dari ${judulRef}.`; b.episode = [{ no: '1', tanggal: d, hook: lane === 'A' ? pilihDari(HOOK_CUPLIKAN, d) : pilihDari(HOOK_TRAILER, addDays(d, 1)), isi, format: 'reels' }]; b.jam = LANE[lane];
  if (b.segmen === 'novel') { b.segmen = 'komik'; }
  b.sumberTrailer = '';
  return { jenis: lane === 'A' ? 'cuplikan' : 'trailer-reels', lane, studio: 'kos', judul: `Reels cuplikan dari ${judulRef}`, isi, format: 'reels', brief: b, ringan: true };
}

function kartuTrailer(d) {
  const N = novelTerjadwal();
  const n = N.find(x => diffDays(d, x.tanggalAcuan) >= 0 && diffDays(d, x.tanggalAcuan) <= 7) || novelAktifPada(d);
  if (!n) return null;
  const luncur = diffDays(d, n.tanggalAcuan) >= 0;
  const kw = n.novelId;
  const nv = { judul: n.judul, platform: 'KaryaKarsa', tautan: n.tautan || '' };
  const A = baseBrief({ segmen: 'novel', peran: 'jembatan', sisi: 'kos', kampanye: `Novel ${n.judul}`, tujuan: 'Menyiapkan paket TRAILER-NOVEL untuk komik trailer Sabtu.', novel: nv, novelId: kw, statusNovel: statusNovel(n, d), babSumber: '1-3', batasBab: '3',
    pola: 'P-02 Komik sebagai trailer', format: '-', episode: [{ no: '1', tanggal: addDays(d, -1), hook: '-', isi: 'Buat blok TRAILER-NOVEL (konflik, satu adegan kunci, satu kutipan, pertanyaan yang terjawab di bab 2–3)', format: '' }],
    cta: '-', kataKunci: kw, kodePromo: '', caraAjakan: '', jam: '', ukur: '-', hindari: 'bocoran setelah bab 3' });
  const isi = `Dodo atau Tata terseret ke konflik ${n.judul} (mis. salah paham saat menguping). Bahan dari paket trailer Novela Studio. Penutup: pertanyaan yang terjawab di bab 2–3${luncur ? `; sebut mulai ${fmtTglPendek(n.tanggalAcuan)}` : ''}`;
  const B = baseBrief({ segmen: 'komik', peran: 'jembatan', sisi: 'kos', kampanye: `Novel ${n.judul}`, tujuan: luncur ? `Trailer peluncuran ${n.judul}.` : `Trailer ${n.judul} untuk menarik pembaca ke bab 1–3 gratis.`, novel: nv, novelId: kw, batasBab: '3',
    pola: 'P-02 Komik sebagai trailer', format: 'carousel', episode: [{ no: '1', tanggal: d, hook: pilihDari(HOOK_TRAILER, d), isi, format: 'carousel' }], cta: `Penasaran? Bab 1–3 gratis. Komen ${kw}, aku kirim tautannya.`, kataKunci: kw, kodePromo: '', caraAjakan: 'dm', jam: LANE.B, ukur: UKUR.jembatan,
    hindari: 'bocoran setelah bab 3', sumberTrailer: '<tempel di sini blok TRAILER-NOVEL dari Novela Studio>' });
  return { jenis: 'trailer', lane: 'B', studio: 'novela+kos', judul: `Trailer komik · ${n.judul}${luncur ? ' (peluncuran)' : ''}`, isi, format: 'carousel', briefA: A, brief: B, duaLangkah: true };
}

function kartuOpsional(d) {
  const k = kampanyeProduk(d);
  const game = getState().kampanye.find(x => x.produk && liniProduk(x.produk) === 'game' && diffDays(x.mulai, d) >= 0 && diffDays(d, x.akhir) >= 0);
  const pk = game || k;
  const isGame = !!game;
  const isi = isGame ? `Rekam layar permainan ${pk.produk} 10–20 detik (tangan anak tanpa wajah/nama/suara); teks hook di bingkai pertama; caption dari menu Promosi Pabrik Main` : `Soal kilat: satu soal dari ${pk?.produk || 'worksheet'} + hitungan mundur 5 detik, tangan mengerjakan lembar cetak`;
  const brief = baseBrief({ segmen: isGame ? 'main' : 'lembar', peran: 'jembatan', sisi: 'pipit', kampanye: pk?.nama || 'Konten opsional', tujuan: 'Demo produk dalam video asli (opsional).', produk: pk ? { nama: pk.produk, harga: pk.harga || '', tautan: pk.tautan || '' } : null,
    pola: isGame ? 'P-04 Demo gameplay' : 'P-05 Soal kilat', format: 'reels', episode: [{ no: '1', tanggal: d, hook: isGame ? 'Main 15 detik: tebak ini level berapa?' : 'Bisa jawab dalam 5 detik?', isi, format: 'reels' }], cta: pk?.kataKunci ? `Komen ${pk.kataKunci}, aku kirim tautannya.` : '', kataKunci: pk?.kataKunci || '', kodePromo: pk?.kodePromo || '', caraAjakan: pk?.kataKunci ? 'dm' : '', jam: LANE.A, ukur: UKUR.jembatan, hindari: 'wajah, nama, seragam, atau suara anak' });
  return { jenis: 'opsional', lane: 'A', studio: 'video', judul: isGame ? `Opsional · Demo game ${pk.produk}` : `Opsional · Soal kilat ${pk?.produk || ''}`, isi, format: 'reels', brief, opsional: true };
}

// ---------- kartu manual dari brief yang sudah ada ----------
function kartuManual(d) {
  const s = getState();
  const out = [];
  for (const b of s.briefs) {
    if (b.status === 'batal' || b.sumber === 'otomatis') continue;
    b.episode.forEach((e, i) => {
      if (e.tanggal !== d) return;
      const format = e.format || b.format || '';
      const lane = laneOf({ brief: b, format, jam: b.jam });
      out.push({ key: `${d}|manual|${b.id}|${i}`, jenis: 'manual', lane, studio: b.segmen === 'novel' ? 'novela' : (format && format !== '-' ? 'kos' : 'tugas'), judul: `${b.kampanye} · ${e.hook && e.hook !== '-' ? e.hook : (e.isi || '').slice(0, 60)}`, isi: e.isi, format: format || '-', manual: { brief: b, ep: e, idx: i } });
    });
  }
  return out;
}

// ---------- rencana mingguan dari Ruang Analis ----------
function rencanaMinggu(d) { return getState().rencana[mondayOf(d)] || null; }

// ---------- semua kartu untuk satu tanggal ----------
function kartuHariRaw(d) {
  const s = getState();
  const mode = s.config.ritmeMode || 'penuh';
  const slots = s.config.ritme.filter(r => r.hari === weekdayIdx(d) && (mode === 'penuh' || r.minimum));
  const manual = kartuManual(d);
  const laneManual = new Set(manual.filter(m => m.lane === 'A' || m.lane === 'B').map(m => m.lane));
  const novelManual = manual.some(m => m.lane === 'C' && m.manual.brief.segmen === 'novel');
  const out = [...manual];
  const rc = rencanaMinggu(d);
  const lewati = new Set((rc?.lewati || []).filter(x => x.tanggal === d).map(x => x.jenis));
  const push = c => { if (!c) return; c.key = c.key || `${d}|${c.jenis}|${c.lane}`; out.push(c); };
  for (const r of slots) {
    if (r.lane === 'C') continue;
    if (laneManual.has(r.lane)) continue;
    let c = null;
    if (/hiburan/i.test(r.label)) c = kartuHiburan(d);
    else if (/Carousel Pipit/i.test(r.label)) c = kartuPipit(d, r.label);
    else if (/cuplikan/i.test(r.label)) c = kartuCuplikan(d, 'A', cariSumber(d, 'A'));
    else if (/Carousel trailer/i.test(r.label)) c = kartuTrailer(d);
    else if (/Reels trailer/i.test(r.label)) c = kartuCuplikan(d, 'B', cariSumber(d, 'B'));
    else if (/Demo|soal kilat/i.test(r.label)) c = kartuOpsional(d);
    if (c && !lewati.has(c.jenis)) push(c);
  }
  if (!novelManual && slots.some(r => r.lane === 'C') && !lewati.has('novel')) push(kartuNovel(d));
  // penyesuaian dari rencana mingguan
  for (const k of (rc?.kartu || []).filter(x => x.tanggal === d)) {
    const c = out.find(x => x.jenis === k.jenis && !x.manual);
    if (c) { c.arahan = k; if (c.brief && k.hook) c.brief.episode[0].hook = k.hook; if (c.brief && k.isi) c.brief.episode[0].isi = k.isi; if (k.isi) c.isi = k.isi; }
    else if (k.jenis === 'lepas' || k.jenis === 'tambahan') {
      const b = baseBrief({ segmen: 'komik', peran: k.peran || 'hiburan', sisi: k.sisi || 'kos', kampanye: 'Arahan Ruang Analis', tujuan: k.isi, format: k.format || 'reels', episode: [{ no: '1', tanggal: d, hook: k.hook || '', isi: k.isi, format: k.format || 'reels' }], jam: LANE[k.sisi === 'pipit' ? 'A' : 'B'], ukur: UKUR[k.peran || 'hiburan'] });
      push({ jenis: `tambahan-${out.length}`, lane: k.sisi === 'pipit' ? 'A' : 'B', studio: 'kos', judul: `Arahan · ${k.hook || k.isi.slice(0, 40)}`, isi: k.isi, format: b.format, brief: b, arahan: k });
    }
  }
  for (const t of (s.tambahan || []).filter(x => x.tanggal === d)) out.push(kartuTambahan(t));
  for (const c of out) { c.tanggal = d; c.state = s.kartu[c.key] || {}; c.catatanSaluran = saluranNote(c.format); }
  return out;
}

// kartu hari ini = susunan otomatis, dikurangi kartu yang dipindah keluar, ditambah kartu yang dipindah masuk
export function kartuHari(d, cache = {}) {
  if (cache[d]) return cache[d];
  const s = getState();
  const pindah = s.pindah || {};
  const out = kartuHariRaw(d).filter(c => !pindah[c.key] || pindah[c.key] === d);
  for (const [key, target] of Object.entries(pindah)) {
    if (target !== d) continue;
    const asal = key.split('|')[0];
    if (asal === d) continue;
    const c = kartuHariRaw(asal).find(x => x.key === key);
    if (!c) continue;
    c.dipindahDari = asal; c.tanggal = d;
    if (c.brief) c.brief.episode.forEach(e => { e.tanggal = d; });
    c.state = s.kartu[c.key] || {};
    out.push(c);
  }
  const order = { A: 0, B: 1, C: 2, T: 3 };
  out.sort((a, b) => order[a.lane] - order[b.lane]);
  cache[d] = out;
  return out;
}

export function pindahkan(c, ke) {
  update(st => {
    if (c.manual) { const b = st.briefs.find(x => x.id === c.manual.brief.id); if (b) b.episode[c.manual.idx].tanggal = ke; return; }
    if (c.tambahan) { const t = st.tambahan.find(x => x.id === c.tambahan.id); if (t) t.tanggal = ke; return; }
    st.pindah = st.pindah || {};
    if (c.key.split('|')[0] === ke) delete st.pindah[c.key]; else st.pindah[c.key] = ke;
  });
}

// ---------- konten tambahan di luar rencana ----------
export function kataKunciDari(nama) {
  const w = String(nama || '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(x => x.length > 2 && !['DAN', 'UNTUK', 'YANG', 'THE'].includes(x));
  return (w[0] || 'INFO').slice(0, 10);
}
function kartuTambahan(t) {
  const d = t.tanggal;
  const key = `tambah|${t.id}`;
  const kw = t.kataKunci || (t.produk?.nama ? kataKunciDari(t.produk.nama) : '');
  const fmt = t.format || 'reels';
  if (t.jenis === 'novel') {
    const novelId = (t.novelId || kataKunciDari(t.judul)).toUpperCase();
    const isi = t.isi || `Coming soon: ${t.judul}${t.tanggalRilis ? `, mulai ${fmtTglPendek(t.tanggalRilis)}` : ''}. Kutipan pendek dari bab 1 + ajakan menunggu`;
    const b = baseBrief({ segmen: 'novel', peran: 'jembatan', sisi: 'kos', kampanye: `Segera: ${t.judul}`, tujuan: `Membangun penasaran sebelum ${t.judul} rilis.`, novel: { judul: t.judul, platform: 'KaryaKarsa', tautan: t.tautan || 'https://karyakarsa.com/bylia' }, novelId, statusNovel: 'siap', babSumber: '1', batasBab: '1',
      format: 'story; threads', episode: [{ no: '1', tanggal: d, hook: t.hook || 'Segera hadir. Tebak dulu ceritanya tentang apa?', isi, format: '' }], cta: `Komen ${novelId}, aku kabari saat rilis.`, kataKunci: novelId, caraAjakan: 'dm', jam: LANE.C, ukur: 'komentar_kata_kunci; jangkauan', hindari: 'bocoran setelah bab 1' });
    return { key, tambahan: t, jenis: 'tambahan', lane: 'C', studio: 'novela', judul: `Tambahan · Coming soon ${t.judul}`, isi, format: 'story; threads', brief: b };
  }
  if (t.jenis === 'produk') {
    const nama = t.produk?.nama || 'produk';
    const komik = fmt === 'carousel';
    const isi = t.isi || (komik ? `Pipit menantang Dodo atau Tata dengan ${nama}; slide akhir menampilkan produknya` : fmt === 'reels' ? `Tunjukkan ${nama} secara singkat (10–20 detik): hasil jadi, cara pakai, siapa yang cocok` : `Story promosi ${nama} dengan stiker tautan`);
    const b = baseBrief({ segmen: komik ? 'komik' : 'lembar', peran: komik || fmt === 'reels' ? 'jembatan' : 'jualan', sisi: t.sisi || 'pipit', kampanye: `Promosi ${nama}`, tujuan: `Memperkenalkan ${nama}.`, produk: { nama, harga: t.produk?.harga || '', tautan: t.produk?.tautan || '' },
      tampilkan: nama, pola: komik ? 'P-01 Produk sebagai tantangan' : '', format: fmt, episode: [{ no: '1', tanggal: d, hook: t.hook || `Baru: ${nama}. Cocok buat siapa?`, isi, format: fmt }],
      cta: kw ? `Komen ${kw}, aku kirim tautannya.` : 'Tautan di bio.', kataKunci: kw, kodePromo: t.kodePromo || '', caraAjakan: kw ? 'dm' : 'bio', jam: LANE[(t.sisi || 'pipit') === 'pipit' ? 'A' : 'B'], ukur: UKUR.jembatan, hindari: 'wajah, nama asli, atau data pribadi anak pembeli' });
    return { key, tambahan: t, jenis: 'tambahan', lane: fmt === 'story' || fmt === 'threads' ? 'C' : ((t.sisi || 'pipit') === 'pipit' ? 'A' : 'B'), studio: 'kos', judul: `Tambahan · Promosi ${nama}`, isi, format: fmt, brief: b };
  }
  // hiburan / bebas
  const sisi = t.sisi || 'kos';
  const isi = t.isi || t.judul;
  const b = baseBrief({ segmen: t.studio === 'novela' ? 'novel' : 'komik', peran: t.peran || 'hiburan', sisi, kampanye: t.judul || 'Konten tambahan', tujuan: t.judul || isi, pola: (t.peran || 'hiburan') === 'hiburan' && sisi === 'kos' ? 'P-03 Tanggal tua relatable' : '', format: fmt,
    episode: [{ no: '1', tanggal: d, hook: t.hook || t.judul || 'Kamu pernah begini?', isi, format: t.studio === 'novela' ? '' : fmt }], cta: (t.peran || 'hiburan') === 'hiburan' ? 'Tag temanmu yang kayak Dodo. / Kamu tim siapa?' : '', jam: LANE[sisi === 'pipit' ? 'A' : 'B'], ukur: UKUR[t.peran || 'hiburan'] });
  if (b.segmen === 'novel') Object.assign(b, { novel: { judul: t.judul, platform: 'KaryaKarsa', tautan: 'https://karyakarsa.com/bylia' }, novelId: kataKunciDari(t.judul), statusNovel: 'siap', babSumber: '1', batasBab: '1', format: 'story; threads' });
  return { key, tambahan: t, jenis: 'tambahan', lane: /story|threads/.test(fmt) ? 'C' : (sisi === 'pipit' ? 'A' : 'B'), studio: t.studio === 'novela' ? 'novela' : 'kos', judul: `Tambahan · ${t.judul || isi.slice(0, 40)}`, isi, format: b.format, brief: b };
}
function cariSumber(d, lane) {
  // cari carousel terdekat (maks. 4 hari ke belakang) tanpa menyusun kartu hari lain secara penuh
  const s = getState();
  const mode = s.config.ritmeMode || 'penuh';
  for (let i = 1; i <= 4; i++) {
    const x = addDays(d, -i);
    const kampAktif = nama => { const k = s.kampanye.find(z => z.nama === nama); return !k || diffDays(d, k.akhir) >= 0; };
    const m = kartuManual(x).find(k => k.lane === lane && /carousel/.test(k.format) && kampAktif(k.manual.brief.kampanye));
    if (m) return { judul: m.judul, brief: m.manual.brief };
    const slots = s.config.ritme.filter(r => r.hari === weekdayIdx(x) && r.lane === lane && (mode === 'penuh' || r.minimum));
    for (const r of slots) {
      const c = /Carousel Pipit/i.test(r.label) ? kartuPipit(x, r.label) : /Carousel trailer/i.test(r.label) ? kartuTrailer(x) : null;
      if (c && c.brief && !c.kosong && kampAktif(c.brief.kampanye)) return c;
    }
  }
  return null;
}

// ---------- brief final (ID diberikan saat pertama disalin) ----------
// Kos Tanggal Tua Studio mewajibkan PRODUK untuk peran jembatan/jualan; novel dijadikan produknya.
function lengkapiProduk(b) {
  if (['komik', 'lembar', 'main'].includes(b.segmen) && (b.peran === 'jembatan' || b.peran === 'jualan') && !b.produk && b.novel) {
    b.produk = { nama: b.novel.judul, harga: 'Bab 1–3 gratis', tautan: b.novel.tautan || 'https://karyakarsa.com/bylia' };
  }
  return b;
}
export function nomorKartu(key, suffix = '') {
  let id;
  update(st => {
    st.kartu[key] = st.kartu[key] || {};
    const k = st.kartu[key];
    if (!k.id) {
      const max = Math.max(st.config.idTerakhir || 0, ...st.briefs.map(b => idNum(b.id)), ...Object.values(st.kartu).map(x => idNum(x.id || '0')));
      k.id = String(max + 1).padStart(3, '0'); st.config.idTerakhir = max + 1;
    }
    id = k.id;
  });
  return id + suffix;
}

export function teksBrief(c, which = 'utama') {
  if (c.manual) {
    // satu brief per hari: hanya episode di tanggal kartu ini
    const b = JSON.parse(JSON.stringify(c.manual.brief));
    b.episode = b.episode.filter(e => e.tanggal === c.tanggal);
    const f = new Set(b.episode.flatMap(e => String(e.format || '').split(';').map(x => x.trim()).filter(Boolean)));
    if (f.size) b.format = [...f].join('; ');
    return briefToText(lengkapiProduk(b));
  }
  const src = which === 'A' ? c.briefA : c.brief;
  const id = nomorKartu(c.key, c.duaLangkah ? (which === 'A' ? 'A' : 'B') : '');
  const b = JSON.parse(JSON.stringify(src));
  b.id = id; b.tanggal = today();
  lengkapiProduk(b);
  simpanBriefOtomatis(b, c);
  return briefToText(b);
}
function simpanBriefOtomatis(b, c) {
  update(st => {
    const i = st.briefs.findIndex(x => x.id === b.id);
    const v = { ...b, status: 'aktif', sumber: 'otomatis', dibuat: today(), episode: b.episode.map(e => ({ ...e, status: (st.kartu[c.key]?.status) || 'rencana', tautan: '' })) };
    if (i >= 0) st.briefs[i] = v; else st.briefs.push(v);
  });
}
export function cekBrief(c) {
  const b0 = c.manual ? c.manual.brief : c.brief;
  if (!b0) return { err: [], warn: [] };
  const b = lengkapiProduk(JSON.parse(JSON.stringify(b0)));
  return validateBrief({ ...b, id: b.id || 'BARU' });
}

export function setStatus(c, status) {
  update(st => {
    st.kartu[c.key] = { ...(st.kartu[c.key] || {}), status, waktu: new Date().toISOString() };
    if (c.manual) { c.manual.ep.status = status; const b = st.briefs.find(x => x.id === c.manual.brief.id); if (b) b.episode[c.manual.idx].status = status; }
    else { const id = st.kartu[c.key].id; for (const b of st.briefs.filter(x => x.id && id && idBase(x.id).replace(/[AB]$/, '') === id)) b.episode.forEach(e => { e.status = status; }); }
  });
}
export function statusOf(c) { return c.manual ? (c.manual.ep.status || 'rencana') : (getState().kartu[c.key]?.status || 'rencana'); }
export function idOf(c) { return c.manual ? c.manual.brief.id : (getState().kartu[c.key]?.id || ''); }

export { STUDIO, HARI };
