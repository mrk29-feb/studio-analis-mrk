import { getState, update, idBase } from '../store.js?v=3';
import { kartuHari, teksBrief, cekBrief, setStatus, statusOf, idOf, LANE } from '../planner.js?v=3';
import { promptGemini } from './data.js?v=3';
import { findBlocks, parseLapor, METRIK_LAPOR } from '../blocks.js?v=3';
import { esc, copyText, today, addDays, diffDays, fmtTgl, toast, HARI, weekdayIdx, mondayOf } from '../util.js?v=3';
import { modal } from '../ui.js?v=3';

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
    <div class="row"><button class="btn small" id="prev">← Kemarin</button>${hari !== today() ? '<button class="btn small" id="now">Hari ini</button>' : ''}<button class="btn small" id="next">Besok →</button></div></div>
    ${rc ? `<div class="note info" style="margin-bottom:12px"><b>Arahan minggu ini dari Ruang Analis.</b>${rc.fokus ? ` Fokus: ${esc(rc.fokus)}.` : ''}${rc.catatan.length ? `<div class="small">${rc.catatan.map(esc).join('<br>')}</div>` : ''}</div>` : ''}
    <div id="cards" class="stack"></div>
    <div id="menunggu" style="margin-top:22px"></div>`;
  el.querySelector('#prev').onclick = () => { hari = addDays(hari, -1); ctx.rerender(); };
  el.querySelector('#next').onclick = () => { hari = addDays(hari, 1); ctx.rerender(); };
  el.querySelector('#now')?.addEventListener('click', () => { hari = today(); ctx.rerender(); });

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
    <h3 style="margin:6px 0 4px">${esc(c.judul)}</h3>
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
