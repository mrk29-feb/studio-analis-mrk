import { getState, update } from '../store.js?v=3';
import { saranPola, kpiPeriode, tahapTerlemah, periodeAktif, baselineIG, liniProduk } from '../metrics.js?v=3';
import { polaToText } from '../blocks.js?v=3';
import { esc, copyText, uid, fmtTgl, today, diffDays, toast, HARI } from '../util.js?v=3';
import { modal, confirmBox, subTabs } from '../ui.js?v=3';

// Taktik promosi per tahap corong (bahan strategi, bukan evaluasi)
export const TAKTIK = {
  jangkauan: { nama: 'Terjangkau', tujuan: 'Lebih banyak orang baru melihat konten.', taktik: [
    'Reels setiap hari; dua detik pertama berisi teks hook yang jelas.',
    'Hiburan P-03 sisi kos dengan CTA berbagi ("Tag temanmu yang kayak Dodo").',
    'Tunggangi momen dari Radar Tren: gajian, tanggal tua, libur, hari besar.',
    'Reels cuplikan wajib beda hook, sampul, dan penutup dari carousel.',
    'Unggah ulang Reels yang sama ke TikTok, FB Pro, dan YouTube Shorts; bandingkan jangkauan.',
    'Tayang ulang komik terbaik lama sebagai cuplikan (sebulan sekali per komik).',
  ] },
  tertarik: { nama: 'Tertarik', tujuan: 'Orang yang melihat ikut berinteraksi.', taktik: [
    'Akhiri dengan pertanyaan yang mudah dijawab: soal P-01 atau "Kamu tim siapa?".',
    'Balas setiap komentar dalam satu jam pertama setelah terbit.',
    'Buat serial bersambung (Ep1–Ep3) supaya orang menunggu lanjutan.',
    'Slide terakhir carousel mengajak menyimpan ("Simpan buat dicoba anak besok").',
  ] },
  klik: { nama: 'Klik tautan', tujuan: 'Pengunjung profil mengetuk tautan ke lynk.', taktik: [
    'Tautan pertama di bio harus lynk.id/kap29.',
    'CTA kata kunci + DM berisi tautan produk spesifik, bukan halaman utama lynk.',
    'Bio menyebut penawaran yang sedang berjalan (mis. "Promo libur Rp19rb").',
    'Sorotan profil: Produk, Novel, Cara Beli.',
    'Story harian dengan stiker tautan ke produk kampanye.',
  ] },
  beli: { nama: 'Membeli', tujuan: 'Pengunjung lynk menjadi pembeli.', taktik: [
    'Produk kampanye di urutan teratas lynk; resale dipindah ke "Koleksi lain".',
    'Kode promo per kampanye dengan potongan kecil, disebut di caption dan DM.',
    'Pratinjau isi produk (2–3 halaman atau cuplikan game) di halaman produk.',
    'Harga coret dan batas waktu yang nyata, bukan buatan.',
    'Bundel naik kelas: Kunci Induk, paket worksheet + game.',
    'Bukti sosial: tangkapan layar ulasan pembeli (dengan izin).',
  ] },
  novel: { nama: 'Novel bab 1→2', tujuan: 'Pembaca bab 1 lanjut ke bab 2–3 lalu membeli.', taktik: [
    'Bab 1 ditutup pertanyaan yang terjawab di bab 2.',
    'Baris "Lanjut: Bab N – judul (gratis) →" dengan tautan di akhir setiap bab gratis.',
    'Promosi menjanjikan jawaban di bab 2–3, bukan sinopsis panjang.',
    'Trailer komik P-02 di slot Sabtu, mengarah ke bab 1–3 gratis.',
    'Edisi Lengkap tersedia sejak hari pertama untuk yang tidak sabar.',
  ] },
  katakunci: { nama: 'Komentar kata kunci', tujuan: 'Penonton meminta tautan lewat komentar.', taktik: [
    'Satu kata kunci pendek per kampanye, mudah diketik.',
    'Sebut kata kunci di slide akhir dan di baris pertama caption.',
    'Sematkan komentar pertama berisi instruksi.',
    'Beri alasan berkomentar: lembar gratis, soal lanjutan, atau tautan bab gratis.',
  ] },
  ulang: { nama: 'Membeli lagi', tujuan: 'Pembeli kembali membeli.', taktik: [
    'Rancang produk berulang di Member Area lynk (mis. Klub Lembar Pipit) — dibahas di tinjauan bulanan.',
    'Rilis musiman terjadwal (libur, Ramadan, tahun ajaran baru).',
    'Kode khusus untuk pembeli lama di file produk (halaman terakhir).',
  ] },
};

export const PRINSIP = [
  'Setiap posting punya satu PERAN: hiburan (jangkauan), jembatan (komentar kata kunci), atau jualan (klik dan beli).',
  'CTA jembatan/jualan memakai kata kunci unik per kampanye; tidak memakai "MAU" atau "link di bio" umum.',
  'Setiap kampanye berproduk punya KODE_PROMO agar konten tersambung ke penjualan.',
  'Carousel untuk pengikut (kedalaman), Reels untuk orang baru; Reels tidak identik dengan carousel.',
  'Reels terbit H+1 dari carousel kecuali brief menentukan lain; hiburan boleh Reels saja.',
  'Novel: promosi diarahkan ke bab 1–3 gratis, bocoran tidak melewati BATAS_BAB.',
  'Satu novel utama dipromosikan aktif dalam satu waktu.',
  'Pola baru berstatus uji; dinilai setelah minimal 3 posting; pensiun bila kalah dua minggu berturut-turut.',
  'Satu eksperimen per minggu, satu variabel, diarahkan ke tahap terlemah.',
  'Anak tetap faceless: tanpa wajah, nama, seragam, atau suara.',
];

let sub = 'kampanye';

export function render(el, ctx) {
  if (ctx.params.tahap) sub = 'playbook';
  const tahapFokus = ctx.params.tahap;
  el.innerHTML = `<div class="sec-head"><div><h1>Strategi</h1><div class="muted">Promosi yang kuat lebih dulu; evaluasi untuk mempertajamnya.</div></div></div>`;
  subTabs(el, [['kampanye', 'Kampanye'], ['playbook', 'Playbook corong'], ['pola', 'Bank pola'], ['hook', 'Hook & CTA'], ['ritme', 'Ritme mingguan'], ['prinsip', 'Prinsip']], sub, k => { sub = k; ctx.rerender(); });
  const box = document.createElement('div'); el.appendChild(box);
  ({ kampanye, playbook, pola, hook, ritme, prinsip })[sub](box, ctx, tahapFokus);
}

// ---------- kampanye ----------
function kampanye(box, ctx) {
  const s = getState();
  const t = today();
  const st = k => diffDays(t, k.mulai) > 0 ? 'akan datang' : diffDays(k.akhir, t) > 0 ? 'selesai' : 'berjalan';
  const order = { 'berjalan': 0, 'akan datang': 1, 'selesai': 2 };
  const list = [...s.kampanye].sort((a, b) => order[st(a)] - order[st(b)] || a.mulai.localeCompare(b.mulai));
  box.innerHTML = `<div class="row between" style="margin-bottom:10px"><div class="muted small">Kampanye mengikat produk, penawaran, kode promo, dan kata kunci. Brief merujuk nama kampanye.</div><button class="btn primary" id="add">+ Kampanye</button></div>
  <div class="grid g2">${list.map(k => `<div class="card"><div class="row between"><h3 style="margin:0">${esc(k.nama)}</h3><span class="chip ${st(k) === 'berjalan' ? 'ok' : st(k) === 'selesai' ? 'rencana' : 'warn'}">${st(k)}</span></div>
    <div class="small muted">${fmtTgl(k.mulai)} – ${fmtTgl(k.akhir)} · sisi ${esc(k.sisi || '-')} · fokus tahap: ${esc(TAKTIK[k.tahap]?.nama || '-')}</div>
    <div style="margin-top:6px">${k.produk ? `<b>${esc(k.produk)}</b> ${esc(k.harga || '')}` : '<span class="muted">Tanpa produk</span>'}</div>
    ${k.penawaran ? `<div class="small">Penawaran: ${esc(k.penawaran)}</div>` : ''}
    <div class="row small" style="margin-top:6px">${k.kataKunci ? `<span class="chip">kata kunci ${esc(k.kataKunci)}</span>` : ''}${k.kodePromo ? `<span class="chip jualan">kode ${esc(k.kodePromo)}</span>` : (k.produk && liniProduk(k.produk) !== 'novel' ? '<span class="chip err">belum ada kode promo</span>' : '')}</div>
    ${k.catatan ? `<div class="small muted" style="margin-top:6px">${esc(k.catatan)}</div>` : ''}
    <div class="row" style="margin-top:8px"><button class="btn small" data-ed="${k.id}">Ubah</button><button class="btn small" data-brief="${k.id}">+ Brief untuk kampanye ini</button><button class="btn small ghost" data-del="${k.id}">Hapus</button></div></div>`).join('')}</div>`;
  box.querySelector('#add').onclick = () => formKampanye(null, ctx);
  box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => formKampanye(s.kampanye.find(k => k.id === b.dataset.ed), ctx));
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus kampanye ini? Brief yang merujuknya tidak ikut terhapus.', () => { update(st => { st.kampanye = st.kampanye.filter(k => k.id !== b.dataset.del); }); ctx.rerender(); }, 'Hapus'));
  box.querySelectorAll('[data-brief]').forEach(b => b.onclick = () => { const k = s.kampanye.find(x => x.id === b.dataset.brief); ctx.go('kalender', { baru: { kampanye: k.nama, sisi: k.sisi, produk: k.produk ? { nama: k.produk, harga: k.harga, tautan: k.tautan } : null, kataKunci: k.kataKunci, kodePromo: k.kodePromo } }); });
}

export function formKampanye(k, ctx) {
  const x = k || { id: uid(), nama: '', mulai: today(), akhir: today(), sisi: 'pipit', produk: '', harga: '', tautan: '', penawaran: '', kodePromo: '', kataKunci: '', tahap: 'beli', catatan: '' };
  const body = document.createElement('div');
  body.innerHTML = `<div class="form-grid">
    <label class="f full">Nama kampanye<input name="nama" value="${esc(x.nama)}"></label>
    <label class="f">Mulai<input type="date" name="mulai" value="${esc(x.mulai)}"></label>
    <label class="f">Selesai<input type="date" name="akhir" value="${esc(x.akhir)}"></label>
    <label class="f">Sisi<select name="sisi">${['pipit', 'kos', 'semua'].map(v => `<option ${x.sisi === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="f">Fokus tahap corong<select name="tahap">${Object.entries(TAKTIK).map(([kk, v]) => `<option value="${kk}" ${x.tahap === kk ? 'selected' : ''}>${esc(v.nama)}</option>`).join('')}</select></label>
    <label class="f">Produk<input name="produk" value="${esc(x.produk)}"></label>
    <label class="f">Harga<input name="harga" value="${esc(x.harga)}" placeholder="Rp19.000"></label>
    <label class="f full">Tautan produk (lynk)<input name="tautan" value="${esc(x.tautan)}"></label>
    <label class="f full">Penawaran<input name="penawaran" value="${esc(x.penawaran)}" placeholder="mis. harga promo libur, bonus, bundel"></label>
    <label class="f">Kata kunci<input name="kataKunci" value="${esc(x.kataKunci)}" placeholder="LIBUR"></label>
    <label class="f">Kode promo lynk<input name="kodePromo" value="${esc(x.kodePromo)}" placeholder="LIBUR"></label>
    <label class="f full">Catatan<textarea name="catatan" style="min-height:70px">${esc(x.catatan)}</textarea></label></div>`;
  modal(k ? 'Ubah kampanye' : 'Kampanye baru', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const f = Object.fromEntries([...body.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]));
    f.kataKunci = f.kataKunci.toUpperCase().replace(/\s/g, ''); f.kodePromo = f.kodePromo.toUpperCase().replace(/\s/g, '');
    if (!f.nama) { toast('Nama kampanye wajib', 'err'); return false; }
    const bentrok = getState().kampanye.find(o => o.id !== x.id && f.kataKunci && o.kataKunci === f.kataKunci && diffDays(o.akhir, f.mulai) <= 0 && diffDays(f.akhir, o.mulai) <= 0);
    if (bentrok) toast(`Kata kunci ${f.kataKunci} juga dipakai kampanye "${bentrok.nama}" di waktu yang sama`, 'err');
    update(st => { const i = st.kampanye.findIndex(o => o.id === x.id); const val = { ...x, ...f }; if (i >= 0) st.kampanye[i] = val; else st.kampanye.push(val); });
    ctx.rerender();
  } }]);
}

// ---------- playbook ----------
function playbook(box, ctx, fokus) {
  const { cur } = periodeAktif();
  let k = kpiPeriode(cur);
  const base = baselineIG();
  if (!k.ig && base) k = { ...k, jangkauanHari: base.jangkauan / base.periode, akunHari: base.akunBerinteraksi / base.periode, klikPerProfil: base.klikTautan / base.kunjunganProfil };
  const { terlemah } = tahapTerlemah(k);
  const weakKey = fokus || terlemah?.key;
  box.innerHTML = `<div class="muted small" style="margin-bottom:10px">Taktik promosi untuk setiap tahap corong. Tahap terlemah saat ini ditandai merah; mulai dari sana.</div>
  <div class="grid g2">${Object.entries(TAKTIK).map(([key, t], i) => `<div class="card" style="${key === weakKey ? 'border:2px solid var(--red)' : ''}">
    <div class="row between"><h3 style="margin:0">${i + 1}. ${esc(t.nama)}</h3>${key === weakKey ? '<span class="chip err">fokus minggu ini</span>' : ''}</div>
    <div class="small muted">${esc(t.tujuan)}</div><ul class="taktik">${t.taktik.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <button class="btn small" data-eks="${key}">Jadikan eksperimen</button></div>`).join('')}</div>`;
  box.querySelectorAll('[data-eks]').forEach(b => b.onclick = () => ctx.go('analisis', { tab: 'eksperimen', tahap: b.dataset.eks }));
}

// ---------- bank pola ----------
function pola(box, ctx) {
  const s = getState();
  const saran = Object.fromEntries(saranPola().map(x => [x.kode, x]));
  box.innerHTML = `<div class="row between" style="margin-bottom:10px"><div class="muted small">Pola dinilai setelah minimal 3 posting ber-LAPOR. Saran dihitung dari ukuran utama per peran.</div><button class="btn primary" id="add">+ Pola</button></div>
  <div class="tbl-wrap"><table class="t"><tr><th>Kode</th><th>Nama & aturan</th><th>Berlaku</th><th class="num">Posting</th><th>Saran</th><th>Status</th><th></th></tr>
  ${s.pola.map(p => { const sr = saran[p.kode] || { n: 0, saran: 'data belum cukup' }; return `<tr><td><b>${esc(p.kode)}</b></td><td><b>${esc(p.nama)}</b><div class="small muted">${esc(p.aturan)}</div>${p.contoh ? `<div class="tiny muted">Contoh: ${esc(p.contoh)}</div>` : ''}</td>
    <td class="small">${esc(p.berlaku)}</td><td class="num">${sr.n}</td><td class="small">${esc(sr.saran)}${sr.rasio != null ? ` (${Math.round(sr.rasio * 100)}% rata-rata peran)` : ''}</td>
    <td><select data-st="${esc(p.kode)}">${['uji', 'terbukti', 'pensiun'].map(v => `<option ${p.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td><div class="row"><button class="btn small" data-copy="${esc(p.kode)}">Salin blok</button><button class="btn small ghost" data-ed="${esc(p.kode)}">Ubah</button></div></td></tr>`; }).join('')}</table></div>`;
  box.querySelectorAll('[data-st]').forEach(sel => sel.onchange = () => { update(st => { st.pola.find(p => p.kode === sel.dataset.st).status = sel.value; }); toast('Status pola diperbarui'); });
  box.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copyText(polaToText(s.pola.find(p => p.kode === b.dataset.copy))));
  box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => formPola(s.pola.find(p => p.kode === b.dataset.ed), ctx));
  box.querySelector('#add').onclick = () => formPola(null, ctx);
}
function formPola(p, ctx) {
  const s = getState();
  const nextKode = 'P-' + String(Math.max(0, ...s.pola.map(x => Number(x.kode.replace(/\D/g, '')) || 0)) + 1).padStart(2, '0');
  const x = p || { kode: nextKode, nama: '', berlaku: '', aturan: '', contoh: '', status: 'uji' };
  const body = document.createElement('div');
  body.innerHTML = `<div class="form-grid"><label class="f">Kode<input name="kode" value="${esc(x.kode)}" ${p ? 'readonly' : ''}></label><label class="f">Nama<input name="nama" value="${esc(x.nama)}"></label>
  <label class="f full">Berlaku untuk segmen (pisahkan dengan ;)<input name="berlaku" value="${esc(x.berlaku)}" placeholder="komik; lembar"></label>
  <label class="f full">Aturan (1–3 kalimat untuk penulis/penyusun)<textarea name="aturan">${esc(x.aturan)}</textarea></label>
  <label class="f full">Contoh<input name="contoh" value="${esc(x.contoh)}"></label></div>`;
  modal(p ? `Ubah ${x.kode}` : 'Pola baru', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const f = Object.fromEntries([...body.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]));
    if (!f.nama) { toast('Nama wajib', 'err'); return false; }
    update(st => { const i = st.pola.findIndex(o => o.kode === x.kode); const v = { ...x, ...f, kode: f.kode.toUpperCase() }; if (i >= 0) st.pola[i] = v; else st.pola.push(v); });
    ctx.rerender();
  } }]);
}

// ---------- hook & cta ----------
function hook(box, ctx) {
  const s = getState();
  const tabel = (arr, kind) => `<table class="t"><tr><th>Teks</th><th>${kind === 'hook' ? 'Pola · sisi' : 'Peran'}</th><th>Catatan</th><th></th></tr>${arr.map(x => `<tr><td><b>${esc(x.teks)}</b><div class="tiny muted">${esc(x.sumber || '')}</div></td>
    <td class="small">${kind === 'hook' ? `${esc(x.pola || '-')} · ${esc(x.sisi || '-')}` : esc(x.peran || '-')}</td><td class="small">${esc(x.catatan || '')}</td>
    <td><div class="row"><button class="btn small" data-cp="${kind}:${x.id}">Salin</button><button class="btn small ghost" data-del="${kind}:${x.id}">Hapus</button></div></td></tr>`).join('')}</table>`;
  box.innerHTML = `<div class="grid g2"><div class="card"><div class="row between"><h3>Bank hook</h3><button class="btn small primary" data-add="hook">+ Hook</button></div><div class="tbl-wrap">${tabel(s.hook, 'hook')}</div></div>
  <div class="card"><div class="row between"><h3>Bank CTA</h3><button class="btn small primary" data-add="cta">+ CTA</button></div><div class="tbl-wrap">${tabel(s.cta, 'cta')}</div></div></div>
  <div class="note info" style="margin-top:12px">Hook yang terbukti menarik (dari LAPOR) disimpan di sini agar bisa dipakai ulang dengan variasi. Catat angka tayangannya di kolom catatan.</div>`;
  box.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.cp.split(':'); copyText(s[k].find(x => x.id === id).teks); });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.del.split(':'); update(st => { st[k] = st[k].filter(x => x.id !== id); }); ctx.rerender(); });
  box.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const k = b.dataset.add; const body = document.createElement('div');
    body.innerHTML = `<div class="form-grid"><label class="f full">Teks<textarea name="teks" style="min-height:70px"></textarea></label>
      ${k === 'hook' ? `<label class="f">Pola<input name="pola" placeholder="P-01"></label><label class="f">Sisi<select name="sisi"><option>pipit</option><option>kos</option></select></label><label class="f full">Sumber<input name="sumber" placeholder="Posting 12 Des"></label>` : `<label class="f">Peran<select name="peran"><option>hiburan</option><option>jembatan</option><option>jualan</option></select></label>`}
      <label class="f full">Catatan<input name="catatan"></label></div>`;
    modal(k === 'hook' ? 'Hook baru' : 'CTA baru', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
      const f = Object.fromEntries([...body.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]));
      if (!f.teks) return false; update(st => st[k].push({ id: uid(), ...f })); ctx.rerender();
    } }]);
  });
}

// ---------- ritme ----------
function ritme(box, ctx) {
  const s = getState();
  const mode = s.config.ritmeMode || 'penuh';
  const lanes = { A: '15.00–18.00 · sisi Pipit', B: '19.00–21.00 · sisi kos & novel', C: 'Story & Threads' };
  box.innerHTML = `<div class="row between" style="margin-bottom:10px"><div class="muted small">Templat slot yang muncul di kalender setiap minggu. Mode minimum dipakai saat minggu sibuk.</div>
    <div class="row"><span class="small">Mode:</span><select id="mode"><option value="penuh" ${mode === 'penuh' ? 'selected' : ''}>Penuh (Reels setiap hari)</option><option value="minimum" ${mode === 'minimum' ? 'selected' : ''}>Minimum</option></select></div></div>
  <div class="tbl-wrap"><table class="t"><tr><th>Hari</th><th>Jalur</th><th>Slot</th><th>Peran</th><th>Format</th><th>Minimum</th><th>Opsional</th><th></th></tr>
  ${s.config.ritme.map((r, i) => `<tr><td>${HARI[r.hari]}</td><td class="small">${esc(lanes[r.lane])}</td><td><input data-f="label" data-i="${i}" value="${esc(r.label)}"></td>
    <td><select data-f="peran" data-i="${i}">${['hiburan', 'jembatan', 'jualan'].map(v => `<option ${r.peran === v ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td><input data-f="format" data-i="${i}" value="${esc(r.format)}"></td>
    <td><input type="checkbox" data-f="minimum" data-i="${i}" ${r.minimum ? 'checked' : ''}></td><td><input type="checkbox" data-f="opsional" data-i="${i}" ${r.opsional ? 'checked' : ''}></td>
    <td><button class="btn small ghost" data-del="${i}">Hapus</button></td></tr>`).join('')}</table></div>
  <div class="row" style="margin-top:10px"><select id="nh">${HARI.map((h, i) => `<option value="${i}">${h}</option>`).join('')}</select><select id="nl">${Object.entries(lanes).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select><button class="btn" id="addr">+ Slot</button></div>`;
  box.querySelector('#mode').onchange = e => { update(st => { st.config.ritmeMode = e.target.value; }); toast('Mode ritme diperbarui'); };
  box.querySelectorAll('[data-f]').forEach(inp => inp.onchange = () => update(st => { const r = st.config.ritme[Number(inp.dataset.i)]; r[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value; }));
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { update(st => st.config.ritme.splice(Number(b.dataset.del), 1)); ctx.rerender(); });
  box.querySelector('#addr').onclick = () => { update(st => st.config.ritme.push({ hari: Number(box.querySelector('#nh').value), lane: box.querySelector('#nl').value, label: 'Slot baru', peran: 'hiburan', format: 'reels' })); ctx.rerender(); };
}

function prinsip(box) {
  box.innerHTML = `<div class="card"><h3>Prinsip yang sudah disepakati</h3><ol>${PRINSIP.map(p => `<li style="margin-bottom:6px">${esc(p)}</li>`).join('')}</ol></div>`;
}
