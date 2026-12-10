// Data awal dari Ruang Analis (10 Des 2026): brief aktif, pola, kampanye, data dasar, momen.
import { findBlocks, parseBrief, parseDataIG, parseDataKK, parsePola } from './blocks.js';

const BRIEF_AWAL = `
===BRIEF-INTEL v1.4===
ID: 001
TANGGAL: 2026-12-10
SEGMEN: komik
PERAN: jembatan
SISI: pipit
KAMPANYE: Libur Sekolah
TUJUAN: Menjual Misi Libur Pipit lewat seri tantangan selama libur sekolah.
PRODUK: Misi Libur Pipit | Rp19.000 | https://lynk.id/kap29/g45xloowwz8r
TAMPILKAN: Misi Libur Pipit — labirin (Ep1), cari kata (Ep2), berhitung (Ep3)
POLA: P-01 Produk sebagai tantangan
FORMAT: carousel; reels
EPISODE: 1 | 2026-12-12 | Pipit: "Om Dodo, cariin Pak RT di sini, dong!" | Dodo tersesat di labirin "Mencari Pak RT", Pak RT malah sudah di ujung | carousel
EPISODE: 1 | 2026-12-13 | Hook Reels berbeda dari slide 1 | Cuplikan Ep1, penutup "soalnya ada di postingan" | reels
EPISODE: 2 | 2026-12-15 | Pipit menantang Tata: "Kak, katanya pinter?" | Tata percaya diri, kalah cepat dari Pipit di cari kata | carousel
EPISODE: 2 | 2026-12-16 | Hook Reels berbeda dari slide 1 | Cuplikan Ep2 | reels
EPISODE: 3 | 2026-12-18 | "Ronde terakhir: Dodo vs Tata vs Pipit" | Lomba berhitung, Pak RT jadi juri, Pipit menang | carousel
EPISODE: 3 | 2026-12-19 | Hook Reels berbeda dari slide 1 | Cuplikan Ep3 | reels
CTA: Bisa selesaikan? Jawab di komentar. Komen LIBUR, aku kirim 14 misi lengkapnya.
KATA_KUNCI: LIBUR
KODE_PROMO: LIBUR
CARA_AJAKAN: dm
JAM: 15.00–18.00
UKUR: tayangan; komentar_kata_kunci; klik_tautan; penjualan
HINDARI: CTA "link di bio" umum; kata kunci MAU; menampilkan kunci jawaban
SUMBER_TRAILER: -
===AKHIR-BRIEF===

===BRIEF-INTEL v1.4===
ID: 002
TANGGAL: 2026-12-10
SEGMEN: lembar
PERAN: jualan
SISI: pipit
KAMPANYE: Hari Ibu
TUJUAN: Paket Hari Ibu tayang di lynk paling lambat 17 Des, lengkap dengan materi promosi.
PRODUK: Paket Hari Ibu | - | -
TAMPILKAN: kartu ucapan/hadiah yang bisa dibuat anak untuk ibunya
POLA: -
FORMAT: story; threads
EPISODE: 1 | 2026-12-17 | Produk tayang + sampul + thumbnail lynk | Pasang di urutan teratas lynk 17–22 Des | story
EPISODE: 2 | 2026-12-20 | "2 hari lagi Hari Ibu, sudah siap kejutan?" | Story pengingat dengan stiker tautan | story
EPISODE: 3 | 2026-12-21 | "Besok Hari Ibu. Cetak malam ini, kasih besok pagi." | Story pengingat terakhir + Threads | story; threads
CTA: Cetak malam ini, kasih besok pagi.
KATA_KUNCI: IBU
KODE_PROMO: IBU
CARA_AJAKAN: dm
JAM: 15.00–18.00
UKUR: klik_tautan; penjualan
HINDARI: produk tayang setelah 17 Des
SUMBER_TRAILER: -
===AKHIR-BRIEF===

===BRIEF-INTEL v1.4===
ID: 003-r2
TANGGAL: 2026-12-10
SEGMEN: komik
PERAN: jembatan
SISI: pipit
KAMPANYE: Hari Ibu
TUJUAN: Mengantar pembaca ke Paket Hari Ibu lewat cerita Pipit menyiapkan kejutan.
PRODUK: Paket Hari Ibu | - | -
TAMPILKAN: lembar kartu/hadiah dari Paket Hari Ibu
POLA: P-01 Produk sebagai tantangan (versi emosional)
FORMAT: carousel; reels
EPISODE: 1 | 2026-12-20 | Pipit berbisik ke Dodo: "Om, bantuin rahasia buat Ibu, ya" | Dodo dan Tata membantu Pipit membuat kartu dari lembar paket; Bu Sigap menerimanya dengan hangat | carousel
EPISODE: 1 | 2026-12-21 | Hook Reels berbeda dari slide 1 | Cuplikan, penutup "lembarnya ada di postingan" | reels
CTA: Komen IBU, aku kirim lembarnya.
KATA_KUNCI: IBU
KODE_PROMO: IBU
CARA_AJAKAN: dm
JAM: 15.00–18.00
UKUR: tayangan; simpan; bagikan; komentar_kata_kunci; penjualan
HINDARI: humor yang meremehkan ibu; terbit sebelum produk 002 tayang
SUMBER_TRAILER: -
===AKHIR-BRIEF===

===BRIEF-INTEL v1.4===
ID: 004-r2
TANGGAL: 2026-12-10
SEGMEN: komik
PERAN: hiburan
SISI: kos
KAMPANYE: Tanggal Tua Desember
TUJUAN: Menjangkau dewasa muda yang belum mengikuti akun lewat situasi akhir tahun yang relatable.
PRODUK: -
TAMPILKAN: -
POLA: P-03 Tanggal tua relatable
FORMAT: reels
EPISODE: 1 | 2026-12-13 | "Sehari setelah 12.12" | Paket Dodo berdatangan, saldonya tinggal receh, Tata melirik kalender, Pak RT tidur di atas kardus | reels
EPISODE: 2 | 2026-12-16 | "Libur akhir tahun: pulang kampung atau bertahan di kos?" | Dodo menghitung ongkos mudik, Tata santai karena sudah menabung; tutup "Kamu tim siapa?" | reels
CTA: Tag temanmu yang kayak Dodo. / Kamu tim siapa?
KATA_KUNCI: -
KODE_PROMO: -
CARA_AJAKAN: -
JAM: 19.00–21.00
UKUR: bagikan; simpan; pengikut_baru; jangkauan
HINDARI: menyebut atau menyisipkan produk; merek marketplace asli
SUMBER_TRAILER: -
===AKHIR-BRIEF===

===BRIEF-INTEL v1.4===
ID: 005
TANGGAL: 2026-12-10
SEGMEN: komik
PERAN: jembatan
SISI: kos
KAMPANYE: Novel Utama Kotabaru
TUJUAN: Dorongan terakhir sebelum Kotabaru tamat, memakai ulang komik "Tata 142 Juta".
PRODUK: -
TAMPILKAN: -
NOVEL: Menghitung Pulang di Kotabaru | KaryaKarsa | -
NOVEL_ID: KOTABARU
BATAS_BAB: 3
POLA: P-02 Komik sebagai trailer
FORMAT: reels
EPISODE: 1 | 2026-12-12 | Tata ketahuan apa? | Rakit ulang dari proyek "Tata 142 Juta", tanpa gambar baru; penutup "Tamat Senin. Bab 1-3 gratis." | reels
CTA: Penasaran 142 juta itu apa? Komen KOTABARU, aku kirim tautan bab 1-3 gratis.
KATA_KUNCI: KOTABARU
KODE_PROMO: -
CARA_AJAKAN: dm
JAM: 19.00–21.00
UKUR: tayangan; komentar_kata_kunci; kunjungan_profil; pembaca_per_bab
HINDARI: hook yang sama dengan carousel aslinya; bocoran setelah bab 3
SUMBER_TRAILER: -
===AKHIR-BRIEF===

===BRIEF-INTEL v1.4===
ID: 006-r2
TANGGAL: 2026-12-10
SEGMEN: novel
PERAN: jualan
SISI: kos
KAMPANYE: Novel Utama Kotabaru
TUJUAN: Menuntaskan rilis harian Kotabaru dan mengalihkan pembaca ke novel berikutnya.
PRODUK: -
TAMPILKAN: -
NOVEL: Menghitung Pulang di Kotabaru | KaryaKarsa | -
NOVEL_ID: KOTABARU
STATUS_NOVEL: tayang
BAB_SUMBER: 6-10
BATAS_BAB: bab yang terbit hari itu
POLA: -
FORMAT: story; threads
EPISODE: 1 | 2026-12-10 | Kutipan cliffhanger bab 6 | Rilis bab 6 + Story + Threads | story; threads
EPISODE: 2 | 2026-12-11 | Kutipan cliffhanger bab 7 | Rilis bab 7 | story; threads
EPISODE: 3 | 2026-12-12 | Kutipan cliffhanger bab 8 | Rilis bab 8; Story ikut membagikan Reels 005 | story; threads
EPISODE: 4 | 2026-12-13 | "Besok bab terakhir." | Rilis bab 9 | story; threads
EPISODE: 5 | 2026-12-14 | "TAMAT." | Rilis bab 10; teaser Surat Hujan di Toko Pijar (mulai 19 Des) di akhir bab/epilog | story; threads
EPISODE: 6 | 2026-12-15 | "Sudah tamat, bisa dibaca maraton." | Story + Threads; sorot di highlight profil | story; threads
CTA: Komen KOTABARU untuk tautannya.
KATA_KUNCI: KOTABARU
KODE_PROMO: -
CARA_AJAKAN: dm
JAM: 19.00–21.00
UKUR: pembaca_per_bab; penjualan; komentar_kata_kunci
HINDARI: kutipan yang membocorkan akhir cerita
SUMBER_TRAILER: -
===AKHIR-BRIEF===

===BRIEF-INTEL v1.4===
ID: 007
TANGGAL: 2026-12-10
SEGMEN: novel
PERAN: jembatan
SISI: kos
KAMPANYE: Perbaikan Corong Bab Awal
TUJUAN: Menekan kebocoran bab 1→2 (Kotabaru: 55→18 pembaca, hanya 33% lanjut).
PRODUK: -
TAMPILKAN: -
NOVEL: Menghitung Pulang di Kotabaru | KaryaKarsa | -
NOVEL_ID: KOTABARU
STATUS_NOVEL: tayang
BAB_SUMBER: 1-2
BATAS_BAB: 3
POLA: -
FORMAT: -
EPISODE: 1 | 2026-12-10 | - | Tambah baris lanjutan + tautan di akhir bab 1 dan bab 2; cek urutan Seri 1-2-3 | -
EPISODE: 2 | 2026-12-17 | - | Aturan baru Novela Studio: bab 1 ditutup pertanyaan yang terjawab di bab 2; ekspor KaryaKarsa menyertakan baris "Lanjut: Bab N" di akhir bab gratis | -
CTA: -
KATA_KUNCI: KOTABARU
KODE_PROMO: -
CARA_AJAKAN: -
JAM: -
UKUR: pembaca_per_bab
HINDARI: merevisi isi cerita Kotabaru selain baris lanjutan
SUMBER_TRAILER: -
===AKHIR-BRIEF===
`;

const POLA_AWAL = `
===POLA-INTEL v1===
KODE: P-01
NAMA: Produk sebagai tantangan
BERLAKU: komik; lembar; main
ATURAN: Produk muncul sebagai soal atau tantangan di dalam cerita, bukan iklan. Tokoh dewasa (Dodo/Tata) ditantang Pipit dan gagal dengan lucu. Slide akhir menampilkan soal asli dan mengajak pembaca menjawab di komentar.
CONTOH: "Tes Mata Anak Kos" (3 Des 2026), tayangan tertinggi 30 hari pertama.
===AKHIR-POLA===
===POLA-INTEL v1===
KODE: P-02
NAMA: Komik sebagai trailer
BERLAKU: komik; novel
ATURAN: Dodo atau Tata terseret ke konflik novel byLia (mis. salah paham saat menguping). Bahan dari paket TRAILER-NOVEL, tanpa bocoran setelah BATAS_BAB. Penutup berupa pertanyaan yang terjawab di bab awal.
CONTOH: "Tata Kena Kasus Korupsi 142 Juta" (5 Des 2026), tiga besar tayangan.
===AKHIR-POLA===
===POLA-INTEL v1===
KODE: P-03
NAMA: Tanggal tua relatable
BERLAKU: komik
ATURAN: Situasi sehari-hari anak kos yang dikenali dewasa muda (gajian cepat habis, belanja impulsif, tagihan). Tanpa produk. Akhiri dengan "Kamu tim siapa?" atau ajakan menandai teman.
CONTOH: -
===AKHIR-POLA===
===POLA-INTEL v1===
KODE: P-04
NAMA: Demo gameplay
BERLAKU: main
ATURAN: Rekaman layar permainan Taman Main (boleh tangan anak tanpa wajah, nama, seragam, atau suara). Teks hook di bingkai pertama, 10–20 detik, akhiri dengan nama gerbang dan harga. Opsional, tidak wajib tiap pekan.
CONTOH: -
===AKHIR-POLA===
===POLA-INTEL v1===
KODE: P-05
NAMA: Soal kilat
BERLAKU: lembar
ATURAN: Satu soal dari worksheet ditampilkan dengan hitungan mundur ("Bisa jawab dalam 5 detik?"), tangan mengerjakan lembar cetak. Jawaban di komentar atau slide terakhir. Opsional, tidak wajib tiap pekan.
CONTOH: -
===AKHIR-POLA===
`;

const DATA_AWAL = `
===DATA-IG v1===
TANGGAL_DATA: 2026-12-10
PERIODE: 30
PENGIKUT: 1263
TAYANGAN: 1614
TAYANGAN_NONPENGIKUT_PERSEN: 58.3
JANGKAUAN: 273
INTERAKSI: 184
AKUN_BERINTERAKSI: 17
KUNJUNGAN_PROFIL: 258
KLIK_TAUTAN: 10
INTERAKSI_FORMAT: story 59.8; posting 30.4; reels 9.8
POPULER: 2026-12-03 | 225
POPULER: 2026-12-03 | 223
POPULER: 2026-12-05 | 190
POPULER: 2026-12-06 | 172
POPULER: 2026-12-08 | 144
===AKHIR-DATA===
===DATA-KK v1===
TANGGAL_DATA: 2026-12-10
NOVEL_ID: KOTABARU
BAB: 1 | Tamu Tak Terduga di Kotabaru | 55 | -
BAB: 2 | Tiga Puluh Hari Menuju Lelang | 18 | -
BAB: 3 | Angka di Bawah Sepuluh Juta | 4 | -
BAB: 4 | Kopi Tubruk dan Transaksi Senja | 4 | -
BAB: 5 | Gerigi Stempel di Malam Hujan | 1 | -
BAB: 6 | Nota yang Hilang dari Laci | 0 | -
BAB: 7 | Jejak Tinta Biru di Kasir | 0 | -
BAB: 8 | Jujur Sebelum Neraca Ditutup | 0 | -
BAB: 9 | Harga Sebuah Pengakuan | 0 | -
BAB: 10 | Perhitungan Baru di Beranda | 0 | -
BAB: 11 | Epilog | 0 | -
PAKET: Menghitung Pulang di Kotabaru — Lengkap + Epilog | - | -
===AKHIR-DATA===
`;

function momenAwal() {
  const m = [];
  const add = (tanggal, nama, jenis, sisi, ide = '', perkiraan = false) => m.push({ tanggal, nama, jenis, sisi, ide, perkiraan });
  // berulang bulanan, Des 2026 – Des 2027
  for (let i = 0; i < 13; i++) {
    const y = 2026 + Math.floor((11 + i) / 12), mo = ((11 + i) % 12) + 1, mm = String(mo).padStart(2, '0');
    add(`${y}-${mm}-01`, 'Awal bulan (banyak gajian masuk)', 'keuangan', 'kos', 'Dodo "kaya sehari"');
    add(`${y}-${mm}-20`, 'Mulai tanggal tua', 'keuangan', 'kos', 'Strategi bertahan Tata vs Dodo');
    add(`${y}-${mm}-25`, 'Gajian (tanggal 25)', 'keuangan', 'kos', 'Rencana belanja vs kenyataan');
    if (mo < 12) add(`${y}-${mm}-${String(Math.min(mo, 28)).padStart(2, '0')}`, `Tanggal kembar ${mo}.${mo} (promo marketplace)`, 'belanja', 'kos', 'Keranjang Dodo vs saldo');
  }
  const tetap = [
    ['2026-12-12', 'Harbolnas 12.12', 'belanja', 'kos', 'Sehari setelah 12.12'],
    ['2026-12-20', 'Libur semester ganjil mulai (beda per daerah)', 'sekolah', 'pipit', 'Misi libur Pipit', true],
    ['2026-12-22', 'Hari Ibu', 'keluarga', 'pipit', 'Kejutan Pipit untuk Bu Sigap'],
    ['2026-12-25', 'Natal', 'hari besar', 'semua', ''],
    ['2026-12-31', 'Malam tahun baru', 'hari besar', 'kos', 'Resolusi keuangan Dodo'],
    ['2027-01-01', 'Tahun Baru 2027', 'hari besar', 'semua', 'Planner & kalender 2027'],
    ['2027-01-04', 'Sekolah masuk lagi (perkiraan)', 'sekolah', 'pipit', 'Persiapan masuk sekolah', true],
    ['2027-02-06', 'Imlek 2578', 'hari besar', 'semua', '', true],
    ['2027-02-08', 'Awal Ramadan 1448 H', 'hari besar', 'semua', 'Lembar Ramadan Pipit', true],
    ['2027-02-14', 'Hari Valentine', 'keluarga', 'kos', 'Romance byLia'],
    ['2027-03-10', 'Idulfitri 1448 H', 'hari besar', 'semua', 'Mudik ala anak kos; THR Dodo', true],
    ['2027-03-31', 'Batas SPT Tahunan orang pribadi', 'keuangan', 'kos', 'SPT pertama Dodo bersama Pak Dhani'],
    ['2027-04-21', 'Hari Kartini', 'hari besar', 'semua', ''],
    ['2027-04-30', 'Batas SPT Tahunan badan', 'keuangan', 'kos', ''],
    ['2027-05-02', 'Hari Pendidikan Nasional', 'sekolah', 'pipit', ''],
    ['2027-05-17', 'Hari Buku Nasional', 'literasi', 'semua', 'Promo novel byLia'],
    ['2027-05-17', 'Iduladha 1448 H', 'hari besar', 'semua', '', true],
    ['2027-06-21', 'Libur kenaikan kelas mulai (perkiraan)', 'sekolah', 'pipit', 'Misi libur Pipit edisi 2', true],
    ['2027-07-12', 'Tahun ajaran baru (perkiraan)', 'sekolah', 'pipit', 'Paket siap sekolah', true],
    ['2027-07-23', 'Hari Anak Nasional', 'keluarga', 'pipit', ''],
    ['2027-08-17', 'HUT RI ke-82', 'hari besar', 'semua', 'Lomba 17-an Pipit & anak kos'],
    ['2027-10-02', 'Hari Batik Nasional', 'hari besar', 'semua', ''],
    ['2027-11-12', 'Hari Ayah', 'keluarga', 'pipit', ''],
    ['2027-11-25', 'Hari Guru Nasional', 'sekolah', 'pipit', 'Perlengkapan guru'],
    ['2027-11-28', 'Hari Dongeng Nasional', 'literasi', 'pipit', ''],
    ['2027-12-12', 'Harbolnas 12.12', 'belanja', 'kos', ''],
    ['2027-12-22', 'Hari Ibu', 'keluarga', 'pipit', ''],
  ];
  for (const t of tetap) add(t[0], t[1], t[2], t[3], t[4], !!t[5]);
  return m.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

export function seedState() {
  const briefs = findBlocks(BRIEF_AWAL).map(b => {
    const x = parseBrief(b);
    x.status = 'aktif';
    x.episode.forEach(e => { e.status = 'rencana'; e.tautan = ''; });
    x.dibuat = '2026-12-10'; x.sumber = 'Ruang Analis';
    return x;
  });
  const pola = findBlocks(POLA_AWAL).map(b => ({ ...parsePola(b), status: 'uji', catatan: '' }));
  const data = { ig: [], lynk: [], kk: [] };
  for (const b of findBlocks(DATA_AWAL)) {
    if (b.type === 'DATA-IG') data.ig.push({ ...parseDataIG(b), sumber: 'MHTML 10 Des (garis awal)' });
    if (b.type === 'DATA-KK') data.kk.push({ ...parseDataKK(b), sumber: 'Tangkapan layar 10 Des (garis awal)' });
  }
  return {
    skema: 1,
    dibuat: new Date().toISOString(),
    config: {
      periodeMulai: '2026-12-10',
      idTerakhir: 7,
      platform: ['instagram', 'threads', 'tiktok', 'facebook', 'youtube-shorts'],
      lini: ['worksheet', 'game', 'novel', 'resale'],
      target: { jangkauan30: 1000, akun30: 60, klikPerProfil: 0.10, beliPerKunjungan: 0.03, bab12: 0.50, komentarKataKunci: 5 },
      novelAktif: 'KOTABARU',
      ritmeMode: 'penuh',
      ritme: [
        { hari: 0, lane: 'B', label: 'Reels hiburan', peran: 'hiburan', format: 'reels', minimum: true },
        { hari: 1, lane: 'A', label: 'Carousel Pipit A', peran: 'jembatan', format: 'carousel', minimum: true },
        { hari: 2, lane: 'A', label: 'Reels cuplikan A', peran: 'jembatan', format: 'reels' },
        { hari: 3, lane: 'A', label: 'Demo game / soal kilat', peran: 'jembatan', format: 'reels', opsional: true },
        { hari: 3, lane: 'B', label: 'Reels hiburan', peran: 'hiburan', format: 'reels' },
        { hari: 4, lane: 'A', label: 'Carousel Pipit B', peran: 'jembatan', format: 'carousel' },
        { hari: 5, lane: 'A', label: 'Reels cuplikan B', peran: 'jembatan', format: 'reels' },
        { hari: 5, lane: 'B', label: 'Carousel trailer novel', peran: 'jembatan', format: 'carousel', minimum: true },
        { hari: 6, lane: 'B', label: 'Reels trailer novel', peran: 'jembatan', format: 'reels' },
        ...[0, 1, 2, 3, 4, 5, 6].map(h => ({ hari: h, lane: 'C', label: 'Story/Threads', peran: 'jualan', format: 'story; threads', minimum: true })),
      ],
    },
    produkLini: [
      { pola: 'taman main|petualangan|rumah pak rt|kunci induk', lini: 'game' },
      { pola: 'misi libur pipit|lembar main pipit|pipit & friends|hari ibu|survive tanggal tua', lini: 'worksheet' },
      { pola: 'novel|karyakarsa|kotabaru|surat hujan|blok c|edisi lengkap|bylia', lini: 'novel' },
    ],
    briefs, pola, data,
    laporan: [],
    kampanye: [
      { id: 'k1', nama: 'Libur Sekolah', mulai: '2026-12-10', akhir: '2027-01-04', sisi: 'pipit', produk: 'Misi Libur Pipit', harga: 'Rp19.000', tautan: 'https://lynk.id/kap29/g45xloowwz8r', penawaran: 'Harga promo libur Rp19.000 (normal Rp49.000)', kodePromo: 'LIBUR', kataKunci: 'LIBUR', tahap: 'beli', catatan: 'Seri "Tantangan Libur Pipit" (brief 001).' },
      { id: 'k2', nama: 'Hari Ibu', mulai: '2026-12-17', akhir: '2026-12-22', sisi: 'pipit', produk: 'Paket Hari Ibu', harga: '', tautan: '', penawaran: 'Cetak malam ini, kasih besok pagi', kodePromo: 'IBU', kataKunci: 'IBU', tahap: 'beli', catatan: 'Produk wajib tayang 17 Des (brief 002), komik 20 Des (003-r2).' },
      { id: 'k3', nama: 'Novel Utama Kotabaru', mulai: '2026-12-10', akhir: '2026-12-15', sisi: 'kos', produk: 'Menghitung Pulang di Kotabaru', harga: '', tautan: '', penawaran: 'Bab 1–3 gratis; tamat 14 Des; Edisi Lengkap + Epilog', kodePromo: '', kataKunci: 'KOTABARU', tahap: 'tertarik', catatan: 'Rilis harian; kebocoran bab 1→2 (brief 007).' },
      { id: 'k4', nama: 'Peluncuran Surat Hujan di Toko Pijar', mulai: '2026-12-19', akhir: '2027-01-08', sisi: 'kos', produk: 'Surat Hujan di Toko Pijar (20 bab)', harga: '', tautan: '', penawaran: 'Bab 1–3 gratis, lalu bab harian', kodePromo: '', kataKunci: '', tahap: 'jangkauan', catatan: 'Brief trailer peluncuran diterbitkan di sesi 13 Des.' },
      { id: 'k5', nama: 'Tanggal Tua Desember', mulai: '2026-12-13', akhir: '2026-12-31', sisi: 'kos', produk: '', harga: '', tautan: '', penawaran: '', kodePromo: '', kataKunci: '', tahap: 'jangkauan', catatan: 'Hiburan P-03 (brief 004-r2).' },
    ],
    eksperimen: [],
    tren: [],
    momen: momenAwal(),
    hook: [
      { id: 'h1', teks: 'Tes Mata Anak Kos', pola: 'P-01', sisi: 'pipit', sumber: 'Posting 3 Des 2026', catatan: 'Tayangan tertinggi 30 hari pertama (±225)' },
      { id: 'h2', teks: 'Tata Kena Kasus Korupsi 142 Juta?!', pola: 'P-02', sisi: 'kos', sumber: 'Posting 5 Des 2026', catatan: 'Tiga besar tayangan (±190)' },
      { id: 'h3', teks: 'Toko buku yang kelihatannya ramai kok saldonya selalu seret menjelang lelang?', pola: '', sisi: 'kos', sumber: 'Posting novel Des 2026', catatan: 'Hook pertanyaan, lebih kuat dari mockup sampul' },
      { id: 'h4', teks: 'Tiga Puluh Hari Menuju Lelang', pola: 'P-02', sisi: 'kos', sumber: 'Judul bab 2 Kotabaru', catatan: 'Dipakai untuk mendorong pembaca ke bab 2' },
    ],
    cta: [
      { id: 'c1', teks: 'Bisa selesaikan? Jawab di komentar. Komen LIBUR, aku kirim 14 misi lengkapnya.', peran: 'jembatan', catatan: 'Kata kunci unik per kampanye' },
      { id: 'c2', teks: 'Tag temanmu yang kayak Dodo.', peran: 'hiburan', catatan: 'Mendorong bagikan' },
      { id: 'c3', teks: 'Kamu tim siapa?', peran: 'hiburan', catatan: 'Kartu penutup dashboard komik' },
      { id: 'c4', teks: 'Penasaran? Komen KOTABARU, aku kirim tautan bab 1-3 gratis.', peran: 'jembatan', catatan: 'Novel' },
      { id: 'c5', teks: 'Cetak malam ini, kasih besok pagi.', peran: 'jualan', catatan: 'Urgensi momen' },
    ],
    catatanSesi: [],
  };
}
