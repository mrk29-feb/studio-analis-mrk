import { getState, update, idBase } from '../store.js?v=5';
import { kartuHari, teksBrief, cekBrief, setStatus, statusOf, idOf, LANE, pindahkan, kataKunciDari } from '../planner.js?v=5';
import { promptGemini } from './data.js?v=5';
import { findBlocks, parseLapor, METRIK_LAPOR } from '../blocks.js?v=5';
import { esc, copyText, today, addDays, diffDays, fmtTgl, fmtTglPendek, toast, HARI, weekdayIdx, mondayOf, uid } from '../util.js?v=5';
import { modal } from '../ui.js?v=5';

let hari = null;

const TEMPAT = {
  kos: 'Tempel di <b>Kos Tanggal Tua Studio</b> (📥 Brief), lalu kirim ke skill Gemini untuk membuat cerita.',
  novela: 'Tempel di <b>Novela Studio</b> (tab Brief), lalu buat materi Story dan Threads.',
  video: 'Rekam sendiri; caption ambil dari menu Promosi di Pabrik Main.',
  tugas: 'Kerjakan langsung; tidak perlu diposting.',
};
const LANE_LABEL = { A: '15.00–18.00 · sisi Pipit', B: '19.00–21.00 · sisi kos & novel', C: 'Story & Threads · malam', T: 'Tugas' };

export function render(el, ctx) {
  if (ctx.params.tanggal) hari = ctx.params.tanggal;
  hari = hari || today();
  const cards = kartuHari(hari);
  const s = getState();
  const rc = s.rencana[mondayOf(hari)];
  el.innerHTML = `<div class="sec-head"><div><h1>${hari === today() ? 'Hari Ini' : HARI[weekdayIdx(hari)]}</h1><div class="muted">${fmtTgl(hari, true)} · ${cards.filter(c => !c.opsional).length} konten${cards.some(c => c.opsional) ? ' + 1 opsional' : ''}</div></div>
    <div class="row"><button class="btn primary small" id="tambah">+ Tambah konten</button><button class="btn small" id="prev">← Kemarin</button>${hari !== today() ? '<button class="btn small" id="now">Hari ini</button>' : ''}<button class="btn small" id="next">Besok →</button></div></div>
    ${rc ? `<div class="note info" style="margin-bottom:12px"><b>Arahan minggu ini dari Ruang Analis.</b>${rc.fokus ? ` Fokus: ${esc(rc.fokus)}.` : ''}${rc.catatan.length ? `<div class="small">${rc.catatan.map(esc).join('<br>')}</div>` : ''}</div>` : ''}
    <div id="terlewat"></div>
    <div id="cards" class="stack"></div>
    <div id="menunggu" style="margin-top:22px"></div>`;
  el.querySelector('#prev').onclick = () => { hari = addDays(hari, -1); ctx.rerender(); };
  el.querySelector('#next').onclick = () => { hari = addDays(hari, 1); ctx.rerender(); };
  el.querySelector('#now')?.addEventListener('click', () => { hari = today(); ctx.rerender(); });
  el.querySelector('#tambah').onclick = () => formTambah(hari, ctx);

  // konten yang terlewat (belum diposting) dalam 7 hari terakhir
  if (hari === today()) {
    const lewat = [];
    const cc = {};
    for (let i = 1; i <= 7; i++) { const d = addDays(today(), -i); if (diffDays(s.config.periodeMulai, d) < 0) continue; for (const c of kartuHari(d, cc)) if (statusOf(c) === 'rencana' && !c.opsional && c.studio !== 'tugas' && c.jenis !== 'novel') lewat.push(c); }
    if (lewat.length) {
      const tw = el.querySelector('#terlewat');
      tw.innerHTML = `<div class="card" style="margin-bottom:14px;background:var(--amber-soft)"><b>Terlewat (${lewat.length})</b><div class="small muted">Konten hari sebelumnya yang belum diposting. Pindahkan ke hari ini atau lewati.</div><div class="stack" id="tl" style="margin-top:8px"></div></div>`;
      lewat.forEach(c => { const r = document.createElement('div'); r.className = 'row between'; r.innerHTML = `<div class="small"><b>${esc(c.judul)}</b> · ${fmtTglPendek(c.tanggal)} · ${esc(c.format)}</div><div class="row"><button class="btn small primary">Pindah ke hari ini</button><button class="btn small ghost">Lewati</button></div>`;
        const [a, b] = r.querySelectorAll('button'); a.onclick = () => { pindahkan(c, today()); toast('Dipindah ke hari ini'); ctx.rerender(); }; b.onclick = () => { setStatus(c, 'lewat'); ctx.rerender(); };
        tw.querySelector('#tl').appendChild(r); });
    }
  }

  const box = el.querySelector('#cards');
  if (!cards.length) box.innerHTML = `<div class="empty">Tidak ada konten terjadwal hari ini.</div>`;
  cards.forEach(c => box.appendChild(kartuEl(c, ctx)));

  // menunggu hasil
  const tunggu = [];
  const cache = {};
  for (let i = 1; i <= 14; i++) {
    const d = addDays(today(), -i);
    for (const c of kartuHari(d, cache)) if (statusOf(c) === 'terbit' && c.studio !== 'tugas') tunggu.push(c);
  }
  const mw = el.querySelector('#menunggu');
  if (tunggu.length) {
    mw.innerHTML = `<h2>Menunggu hasil (${tunggu.length})</h2><p class="small muted">Konten yang sudah diposting minimal sehari. Isi angkanya agar bisa dievaluasi.</p><div class="stack" id="tw"></div>`;
    tunggu.forEach(c => { const r = document.createElement('div'); r.className = 'card row between'; r.innerHTML = `<div><b>${esc(c.judul)}</b><div class="small muted">${fmtTgl(c.tanggal, true)} · ${esc(c.format)}${idOf(c) ? ' · ' + esc(idOf(c)) : ''}</div></div><button class="btn primary small">Isi hasil</button>`; r.querySelector('button').onclick = () => formHasil(c, ctx); mw.querySelector('#tw').appendChild(r); });
  }
}

function kartuEl(c, ctx) {
  const st = statusOf(c);
  const el = document.createElement('div');
  el.className = 'card';
  if (c.opsional) el.style.opacity = st === 'rencana' ? '.85' : '1';
  if (c.lane === 'A') el.style.borderLeft = '5px solid var(--orange)';
  if (c.lane === 'B') el.style.borderLeft = '5px solid var(--teal)';
  if (c.lane === 'C') el.style.borderLeft = '5px solid var(--plum)';
  const v = cekBrief(c);
  const studioKey = c.studio === 'novela+kos' ? 'kos' : c.studio;
  const chip = { rencana: 'rencana', terbit: 'terbit', dilapor: 'dilapor', lewat: 'batal', diproduksi: 'diproduksi' }[st] || 'rencana';
  const labelSt = { rencana: 'belum', terbit: 'sudah diposting', dilapor: 'hasil tercatat', lewat: 'dilewati', diproduksi: 'diproduksi' }[st] || st;
  el.innerHTML = `<div class="row between"><div class="small muted">${esc(LANE_LABEL[c.lane] || '')} · ${esc(c.format)}${c.opsional ? ' · <b>opsional</b>' : ''}</div><span class="chip ${chip}">${esc(labelSt)}</span></div>
    <h3 style="margin:6px 0 4px">${esc(c.judul)}</h3>${c.dipindahDari ? `<div class="tiny muted">dipindah dari ${fmtTglPendek(c.dipindahDari)}</div>` : ''}
    <div class="small">${esc(c.isi || '')}</div>
    ${c.arahan ? `<div class="note info small" style="margin-top:6px">Arahan Ruang Analis${c.arahan.hook ? `: hook "${esc(c.arahan.hook)}"` : ''}</div>` : ''}
    ${c.kosong ? `<div class="note warn small" style="margin-top:6px">${esc(c.isi)}</div>` : ''}
    ${v.err.length && !c.kosong ? `<div class="note err small" style="margin-top:6px">${v.err.map(esc).join('<br>')}</div>` : ''}
    <ol class="small" style="margin:10px 0 6px;padding-left:18px">${langkah(c).map(x => `<li>${x}</li>`).join('')}</ol>
    ${c.catatanSaluran?.length ? `<div class="small muted">${c.catatanSaluran.map(esc).join(' ')}</div>` : ''}
    <div class="row" style="margin-top:8px" id="btns"></div>`;
  const btns = el.querySelector('#btns');
  const add = (label, cls, fn) => { const b = document.createElement('button'); b.className = `btn ${cls || ''}`; b.textContent = label; b.onclick = fn; btns.appendChild(b); };
  if (!c.kosong && c.studio !== 'tugas') {
    if (c.duaLangkah) {
      add('1 · Salin untuk Novela Studio', 'primary', () => { copyText(teksBrief(c, 'A')); });
      add('2 · Salin untuk Kos Tanggal Tua', 'primary', () => { copyText(teksBrief(c, 'B')); });
    } else if (c.studio !== 'video' || c.brief) add(`Salin untuk ${c.studio === 'novela' ? 'Novela Studio' : c.studio === 'video' ? 'catatan' : 'Kos Tanggal Tua'}`, 'primary', () => { copyText(teksBrief(c)); });
  }
  if (st === 'rencana' || st === 'diproduksi') add(c.studio === 'tugas' ? '✓ Selesai' : '✓ Sudah diposting', '', () => { if (!c.manual && c.studio !== 'tugas') teksBrief(c, c.duaLangkah ? 'B' : 'utama'); setStatus(c, c.studio === 'tugas' ? 'dilapor' : 'terbit'); ctx.rerender(); });
  if (st === 'terbit') add('Isi hasil', 'primary', () => formHasil(c, ctx));
  if (st === 'rencana') add(c.opsional ? 'Lewati (tidak sempat)' : 'Lewati', 'ghost', () => { setStatus(c, 'lewat'); ctx.rerender(); });
  if (st === 'lewat' || st === 'terbit' || st === 'dilapor') add('↺ Kembalikan', 'ghost', () => { setStatus(c, 'rencana'); ctx.rerender(); });
  if (st === 'rencana') add('Pindahkan…', 'ghost', () => {
    const body = document.createElement('div');
    body.innerHTML = `<label class="f">Pindah ke tanggal<input type="date" id="ke" value="${addDays(c.tanggal, 1)}"></label>`;
    modal('Pindahkan konten', body, [{ label: 'Batal' }, { label: 'Pindahkan', cls: 'primary', onClick: () => { const ke = body.querySelector('#ke').value; if (!ke) return false; pindahkan(c, ke); toast(`Dipindah ke ${fmtTglPendek(ke)}`); ctx.rerender(); } }]);
  });
  if (c.tambahan) add('Hapus', 'ghost', () => { update(st => { st.tambahan = st.tambahan.filter(x => x.id !== c.tambahan.id); }); ctx.rerender(); });
  return el;
}

function langkah(c) {
  if (c.studio === 'tugas') return ['Kerjakan tugas ini, lalu klik <b>Selesai</b>.'];
  if (c.duaLangkah) return ['Klik <b>1 · Salin untuk Novela Studio</b>, tempel di Novela Studio, minta paket trailer.', 'Klik <b>2 · Salin untuk Kos Tanggal Tua</b>, tempel di Kos Tanggal Tua Studio, lalu ganti baris "&lt;tempel di sini…&gt;" dengan paket trailer dari langkah 1.', 'Buat komiknya, posting carousel, klik <b>Sudah diposting</b>.'];
  if (c.ringan) return ['Buka proyek komik sumber di dashboard komik dan rakit Reels cuplikan (tanpa Gemini, tanpa gambar baru).', 'Klik <b>Salin</b> bila studio perlu brief-nya untuk caption.', 'Posting Reels, klik <b>Sudah diposting</b>.'];
  if (c.studio === 'video') return ['Rekam layar atau tangan mengerjakan lembar, tanpa wajah anak.', TEMPAT.video, 'Posting, klik <b>Sudah diposting</b>.'];
  return ['Klik tombol <b>Salin</b>.', TEMPAT[c.studio] || TEMPAT.kos, 'Posting, lalu klik <b>Sudah diposting</b>.'];
}

const FIELD = [['TAYANGAN', 'Tayangan'], ['JANGKAUAN', 'Akun dijangkau'], ['SIMPAN', 'Disimpan'], ['BAGIKAN', 'Dibagikan'], ['KOMENTAR_KATA_KUNCI', 'Komentar berisi kata kunci'], ['KUNJUNGAN_PROFIL', 'Kunjungan profil'], ['KLIK_TAUTAN', 'Klik tautan'], ['PENGIKUT_BARU', 'Pengikut baru']];

export function formHasil(c, ctx) {
  const id = c.manual ? c.manual.brief.id : idBase(teksBrief(c, c.duaLangkah ? 'B' : 'utama').match(/ID: (\S+)/)[1]);
  const s = getState();
  const brief = s.briefs.find(b => b.id === id) || c.manual?.brief;
  const body = document.createElement('div');
  body.innerHTML = `<p class="small muted">Buka statistik posting ini di Instagram. Isi angka yang terlihat saja; kosongkan yang tidak ada.</p>
    <div class="form-grid">${FIELD.map(([k, l]) => `<label class="f">${l}<input data-k="${k}" inputmode="numeric"></label>`).join('')}</div>
    <details class="box" style="margin-top:12px"><summary>Atau lewat tangkapan layar + Gemini</summary>
      <p class="small">Salin prompt, kirim ke Gemini bersama tangkapan layar statistiknya, lalu tempel jawabannya di bawah.</p>
      <button class="btn small" id="pg">Salin prompt Gemini</button>
      <textarea id="ans" class="mono" style="margin-top:8px" placeholder="===LAPOR-INTEL ..."></textarea></details>`;
  body.querySelector('#pg').onclick = () => copyText(promptGemini('lapor', { brief, tanggal: today() }));
  modal(`Hasil · ${c.judul}`, body, [{ label: 'Batal' }, { label: 'Simpan hasil', cls: 'primary', onClick: () => {
    let m = {};
    const ans = body.querySelector('#ans').value.trim();
    if (ans) {
      const bl = findBlocks(ans).find(b => b.type === 'LAPOR-INTEL');
      if (!bl) { toast('Blok LAPOR tidak ditemukan di jawaban Gemini', 'err'); return false; }
      const lp = parseLapor(bl);
      m = lp.posting[0]?.m || {};
    } else {
      for (const [k] of FIELD) { const v = body.querySelector(`[data-k="${k}"]`).value.trim().replace(/\./g, ''); if (v !== '') m[k] = Number(v); }
    }
    if (!Object.keys(m).length) { toast('Isi minimal satu angka', 'err'); return false; }
    update(st => {
      const no = c.manual ? String(c.manual.ep.no) : (brief?.episode[0]?.no || '1');
      const tanggalData = today();
      const ada = st.laporan.find(l => l.id === id && l.posting.some(p => p.tanggal === c.tanggal && p.platform === c.format));
      const posting = { no, tanggal: c.tanggal, platform: c.format, tautan: '', m };
      if (ada) { const i = ada.posting.findIndex(p => p.tanggal === c.tanggal && p.platform === c.format); ada.posting[i] = posting; ada.tanggalData = tanggalData; }
      else st.laporan.push({ versi: '1.4', id, tanggalData, waktuUkur: `${diffDays(c.tanggal, tanggalData)} hari`, babTerbit: null, pembacaPerBab: [], penjualan: { jumlah: null, nominal: null }, catatan: '', posting: [posting] });
    });
    setStatus(c, 'dilapor');
    toast('Hasil tersimpan');
    ctx.rerender();
  } }]);
}

// ---------- tambah konten di luar rencana ----------
function formTambah(tgl, ctx) {
  const s = getState();
  const produkList = [...new Set([...(s.katalogLynk || []).map(p => p.nama), ...s.kampanye.filter(k => k.produk).map(k => k.produk)])];
  const body = document.createElement('div');
  body.innerHTML = `<div class="form-grid">
    <label class="f">Jenis<select name="jenis"><option value="produk">Promosi produk (mis. worksheet custom nama)</option><option value="novel">Coming soon novel baru</option><option value="hiburan">Hiburan</option><option value="bebas">Lainnya</option></select></label>
    <label class="f">Tanggal<input type="date" name="tanggal" value="${tgl}"></label>
    <div class="full" data-j="produk"><div class="form-grid">
      <label class="f">Nama produk<input name="p_nama" list="dl-pr"><datalist id="dl-pr">${produkList.map(p => `<option>${esc(p)}</option>`).join('')}</datalist></label>
      <label class="f">Harga<input name="p_harga" placeholder="Rp25.000"></label>
      <label class="f full">Tautan produk<input name="p_tautan" placeholder="https://lynk.id/kap29/..."></label>
      <label class="f">Bentuk<select name="format_p"><option value="carousel">Carousel komik (tantangan Pipit)</option><option value="reels">Reels singkat</option><option value="story">Story</option></select></label>
      <label class="f">Sasaran<select name="sisi_p"><option value="pipit">Orang tua (sisi Pipit)</option><option value="kos">Dewasa muda (sisi kos)</option></select></label>
      <label class="f">Kata kunci komentar<input name="kw" placeholder="otomatis dari nama produk"></label>
      <label class="f">Kode promo (opsional)<input name="kode"></label></div></div>
    <div class="full" data-j="novel"><div class="form-grid">
      <label class="f">Judul novel<input name="n_judul"></label><label class="f">Tanggal rilis (perkiraan)<input type="date" name="n_rilis"></label></div></div>
    <div class="full" data-j="hiburan"><div class="form-grid">
      <label class="f full">Tema<input name="h_tema" placeholder="mis. Harbolnas 12.12: Dodo ngumpetin paket"></label>
      <label class="f">Sisi<select name="sisi_h"><option value="kos">Sisi kos</option><option value="pipit">Sisi Pipit</option></select></label></div></div>
    <div class="full" data-j="bebas"><div class="form-grid">
      <label class="f full">Judul<input name="b_judul"></label>
      <label class="f">Dibuat di<select name="b_studio"><option value="kos">Kos Tanggal Tua Studio</option><option value="novela">Novela Studio</option></select></label>
      <label class="f">Bentuk<select name="b_format"><option>reels</option><option>carousel</option><option>story</option><option>threads</option></select></label>
      <label class="f">Peran<select name="b_peran"><option>hiburan</option><option>jembatan</option><option>jualan</option></select></label>
      <label class="f">Sisi<select name="b_sisi"><option>kos</option><option>pipit</option></select></label></div></div>
    <label class="f full">Hook (opsional; kosongkan agar dibuatkan)<input name="hook"></label>
    <label class="f full">Isi / catatan (opsional)<input name="isi"></label></div>`;
  const sync = () => { const j = body.querySelector('[name="jenis"]').value; body.querySelectorAll('[data-j]').forEach(x => { x.style.display = x.dataset.j === j ? '' : 'none'; }); };
  body.querySelector('[name="jenis"]').onchange = sync; sync();
  body.querySelector('[name="p_nama"]').addEventListener('change', () => {
    const n = body.querySelector('[name="p_nama"]').value; const kw = body.querySelector('[name="kw"]'); if (!kw.value) kw.placeholder = kataKunciDari(n);
    const k = s.kampanye.find(x => x.produk === n); if (k) { const set = (nm, v) => { const i = body.querySelector(`[name="${nm}"]`); if (!i.value && v) i.value = v; }; set('p_harga', k.harga); set('p_tautan', k.tautan); set('kw', k.kataKunci); set('kode', k.kodePromo); }
    const kat = (s.katalogLynk || []).find(x => x.nama === n); if (kat && !body.querySelector('[name="p_harga"]').value) body.querySelector('[name="p_harga"]').value = `Rp${Number(kat.harga).toLocaleString('id-ID')}`;
  });
  modal('Tambah konten di luar rencana', body, [{ label: 'Batal' }, { label: 'Tambahkan', cls: 'primary', onClick: () => {
    const g = n => (body.querySelector(`[name="${n}"]`)?.value || '').trim().replace(/\|/g, '/');
    const j = g('jenis');
    const t = { id: uid(), jenis: j, tanggal: g('tanggal') || tgl, hook: g('hook'), isi: g('isi') };
    if (j === 'produk') { if (!g('p_nama')) { toast('Nama produk wajib', 'err'); return false; } Object.assign(t, { produk: { nama: g('p_nama'), harga: g('p_harga'), tautan: g('p_tautan') }, format: g('format_p'), sisi: g('sisi_p'), kataKunci: (g('kw') || kataKunciDari(g('p_nama'))).toUpperCase().replace(/\s/g, ''), kodePromo: g('kode').toUpperCase() }); }
    else if (j === 'novel') { if (!g('n_judul')) { toast('Judul novel wajib', 'err'); return false; } Object.assign(t, { judul: g('n_judul'), tanggalRilis: g('n_rilis') }); }
    else if (j === 'hiburan') { if (!g('h_tema')) { toast('Tema wajib', 'err'); return false; } Object.assign(t, { judul: g('h_tema'), sisi: g('sisi_h'), format: 'reels', peran: 'hiburan' }); }
    else { if (!g('b_judul')) { toast('Judul wajib', 'err'); return false; } Object.assign(t, { judul: g('b_judul'), studio: g('b_studio'), format: g('b_format'), peran: g('b_peran'), sisi: g('b_sisi') }); }
    update(st => { st.tambahan.push(t); });
    toast(`Ditambahkan ke ${fmtTglPendek(t.tanggal)}`);
    ctx.rerender();
  } }]);
}
