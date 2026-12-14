import { getState, update, setPassword, resetAll, exportJson, importJson } from '../store.js?v=7';
import { liniProduk } from '../metrics.js?v=7';
import { formKampanye } from './strategi.js?v=7';
import { esc, toast, today, diffDays, fmtTgl, addDays, download } from '../util.js?v=7';
import { modal, confirmBox } from '../ui.js?v=7';

const GENRE_NV = ['Romance', 'Komedi romantis', 'Misteri romantis', 'Fantasi ringan', 'Romance sejarah', 'Petualangan', 'Thriller psikologis ringan', 'Coming of age'];
const STATUS_NV = [['otomatis', 'Otomatis (dari tanggal)'], ['tamat', 'Tamat'], ['berjalan', 'Berjalan'], ['segera', 'Segera']];
const terjadwal = n => /^\d{4}-\d{2}-\d{2}$/.test(n.tanggalAcuan || '');

export function render(el, ctx) {
  const s = getState();
  const plan = s.config.plan;
  const t = s.config.target;
  const sal = plan.saluran;
  const t0 = today();
  const produk = s.kampanye.filter(k => k.produk && liniProduk(k.produk) !== 'novel');
  el.innerHTML = `<div class="sec-head"><div><h1>Pengaturan</h1><div class="muted">Diisi sekali; rencana harian disusun otomatis dari sini.</div></div></div>
  <div class="card"><div class="row between"><h3>Novel (urutan rilis)</h3><button class="btn small" id="add-nv">+ Novel</button></div>
    <p class="small muted">Isi bab terakhir yang sudah rilis dan tanggalnya. Dashboard menghitung sendiri bab berikutnya (rilis setiap hari), hari tamat, dan hitung mundur novel berikutnya. Novel yang belum punya jadwal: kosongkan tanggalnya dan pilih status "segera". Novel itu tidak masuk rencana harian, tapi tetap ikut di Reels Iklan.</p>
    <div class="tbl-wrap"><table class="t"><tr><th>Judul</th><th>Genre</th><th>Status</th><th>Kode</th><th>Tautan KaryaKarsa</th><th class="num">Jumlah bab</th><th class="num">Bab gratis</th><th class="num">Bab acuan</th><th>Tanggal bab acuan rilis</th><th>Tamat</th><th></th></tr>
    ${plan.novel.map((n, i) => `<tr><td><input data-n="${i}" data-k="judul" value="${esc(n.judul)}"></td><td><input data-n="${i}" data-k="genre" list="genre-nv" value="${esc(n.genre || '')}" placeholder="mis. Romance" style="width:150px"></td>
      <td><select data-n="${i}" data-k="status" style="width:auto">${STATUS_NV.map(([v, l]) => `<option value="${v}" ${(n.status || 'otomatis') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td><input data-n="${i}" data-k="novelId" value="${esc(n.novelId)}" style="width:120px"></td><td><input data-n="${i}" data-k="tautan" value="${esc(n.tautan)}"></td>
      <td><input data-n="${i}" data-k="jumlahBab" value="${n.jumlahBab}" style="width:64px"></td><td><input data-n="${i}" data-k="gratis" value="${n.gratis}" style="width:64px"></td><td><input data-n="${i}" data-k="babAcuan" value="${n.babAcuan}" style="width:64px"></td>
      <td><input type="date" data-n="${i}" data-k="tanggalAcuan" value="${esc(n.tanggalAcuan)}"></td><td class="small">${terjadwal(n) ? fmtTgl(addDays(n.tanggalAcuan, n.jumlahBab - n.babAcuan)) : '<span class="muted">belum dijadwalkan</span>'}</td><td><button class="btn small ghost" data-rm="${i}">Hapus</button></td></tr>`).join('')}</table></div>
    <datalist id="genre-nv">${GENRE_NV.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
    <p class="tiny muted">Genre dan status dipakai Reels Iklan versi B: semua judul ditulis per genre, yang belum rilis diberi tanda "segera". Status "otomatis" dihitung dari tanggal (belum mulai = segera, sedang rilis = berjalan, lewat hari tamat = tamat).</p>
    <p class="tiny muted">Contoh: Kotabaru bab acuan 6 rilis 10 Des → 11 Des bab 7. Novel baru: bab acuan = bab gratis terakhir (3) pada tanggal peluncuran, karena bab 1–3 rilis bersamaan.</p></div>

  <div class="card" style="margin-top:14px"><div class="row between"><h3>Produk yang dipromosikan</h3><button class="btn small" id="add-pr">+ Produk</button></div>
    <p class="small muted">Carousel Pipit otomatis mempromosikan produk yang aktif di tanggal itu (yang periodenya paling pendek diutamakan, mis. Hari Ibu di atas Libur Sekolah).</p>
    <table class="t"><tr><th>Produk</th><th>Periode</th><th>Kata kunci</th><th>Kode promo</th><th></th></tr>${produk.map(k => `<tr><td><b>${esc(k.produk)}</b> ${esc(k.harga || '')}<div class="tiny muted">${esc(k.nama)}${k.tautan ? '' : ' · <span style="color:var(--red)">tautan belum diisi</span>'}</div></td><td class="small">${fmtTgl(k.mulai)} – ${fmtTgl(k.akhir)}${diffDays(k.mulai, t0) >= 0 && diffDays(t0, k.akhir) >= 0 ? ' <span class="chip ok">aktif</span>' : ''}</td><td>${esc(k.kataKunci || '-')}</td><td>${esc(k.kodePromo || '-')}</td><td><button class="btn small" data-ed="${k.id}">Ubah</button></td></tr>`).join('')}</table></div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Saluran</h3><div class="stack">${[['carousel', 'IG feed (carousel)'], ['reels', 'IG Reels'], ['story', 'IG Story'], ['threads', 'Threads'], ['tiktok', 'TikTok (unggah ulang Reels)'], ['facebook', 'Facebook Pro (bagikan Reels)']].map(([k, l]) => `<label class="row small"><input type="checkbox" data-sal="${k}" style="width:auto" ${sal[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
    <div class="card"><h3>Ritme</h3><select id="mode"><option value="penuh" ${(s.config.ritmeMode || 'penuh') === 'penuh' ? 'selected' : ''}>Penuh: Reels setiap hari, carousel 3×/minggu</option><option value="minimum" ${s.config.ritmeMode === 'minimum' ? 'selected' : ''}>Minimum: 1 hiburan, 1 Pipit, trailer Sabtu, Story harian</option></select>
      <p class="small muted" style="margin-top:8px">Slot mingguan: Sen hiburan · Sel carousel Pipit · Rab cuplikan · Kam hiburan + opsional demo · Jum carousel Pipit · Sab cuplikan + trailer novel · Min Reels trailer · setiap malam Story/Threads novel.</p></div>
  </div>

  <details class="box" style="margin-top:14px"><summary>Lanjutan: target, kelompok produk, kata sandi, cadangan</summary>
    <div class="grid g2" style="margin-top:10px">
      <div><h3>Target</h3><div class="form-grid">
        <label class="f">Akun dijangkau / 30 hari<input data-t="jangkauan30" value="${t.jangkauan30}"></label><label class="f">Akun berinteraksi / 30 hari<input data-t="akun30" value="${t.akun30}"></label>
        <label class="f">Klik ÷ kunjungan profil (%)<input data-t="klikPerProfil" data-pct value="${t.klikPerProfil * 100}"></label><label class="f">Beli ÷ kunjungan lynk (%)<input data-t="beliPerKunjungan" data-pct value="${t.beliPerKunjungan * 100}"></label>
        <label class="f">Novel bab 1→2 (%)<input data-t="bab12" data-pct value="${t.bab12 * 100}"></label><label class="f">Komentar kata kunci / posting<input data-t="komentarKataKunci" value="${t.komentarKataKunci}"></label></div></div>
      <div><h3>Kelompok produk lynk</h3>${s.produkLini.map((r, i) => `<div class="row" style="margin-bottom:6px"><input data-pl="${i}" value="${esc(r.pola)}"><span class="chip">${esc(r.lini)}</span></div>`).join('')}<p class="tiny muted">Selain pola ini dihitung resale.</p>
        <h3 style="margin-top:12px">Kata sandi</h3><div class="row"><input type="password" id="pw" placeholder="Kata sandi baru" style="max-width:200px"><button class="btn small" id="pw-sv">Ganti</button></div>
        <h3 style="margin-top:12px">Cadangan</h3><div class="row"><button class="btn small" id="dl">💾 Unduh</button><label class="btn small">⤒ Pulihkan<input type="file" id="up" accept=".json" hidden></label><button class="btn small danger" id="rs">Atur ulang</button></div></div>
    </div></details>
  <p class="small muted" style="margin-top:14px">Studio Analis v2.2 · tanpa AI · data hanya di browser ini.</p>`;

  el.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { update(st => { const n = st.config.plan.novel[Number(i.dataset.n)]; const k = i.dataset.k; n[k] = ['jumlahBab', 'gratis', 'babAcuan'].includes(k) ? Number(i.value) : (k === 'novelId' ? i.value.toUpperCase().replace(/\s/g, '') : i.value.trim()); }); toast('Novel disimpan'); ctx.rerender(); });
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => confirmBox('Hapus novel ini dari urutan rilis?', () => { update(st => st.config.plan.novel.splice(Number(b.dataset.rm), 1)); ctx.rerender(); }, 'Hapus'));
  el.querySelector('#add-nv').onclick = () => { update(st => { const last = st.config.plan.novel.filter(terjadwal).pop(); const mulai = last ? addDays(last.tanggalAcuan, last.jumlahBab - last.babAcuan + 5) : today(); st.config.plan.novel.push({ novelId: 'NOVELBARU', judul: 'Judul novel', tautan: 'https://karyakarsa.com/bylia', jumlahBab: 10, babAcuan: 3, tanggalAcuan: mulai, gratis: 5, genre: '', status: 'otomatis' }); }); ctx.rerender(); };
  el.querySelector('#add-pr').onclick = () => formKampanye(null, ctx);
  el.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => formKampanye(s.kampanye.find(k => k.id === b.dataset.ed), ctx));
  el.querySelectorAll('[data-sal]').forEach(i => i.onchange = () => { update(st => { st.config.plan.saluran[i.dataset.sal] = i.checked; }); toast('Saluran disimpan'); });
  el.querySelector('#mode').onchange = e => { update(st => { st.config.ritmeMode = e.target.value; }); toast('Ritme disimpan'); };
  el.querySelectorAll('[data-t]').forEach(i => i.onchange = () => { const v = Number(i.value.replace(',', '.')); if (!Number.isFinite(v)) return; update(st => { st.config.target[i.dataset.t] = i.hasAttribute('data-pct') ? v / 100 : v; }); toast('Target disimpan'); });
  el.querySelectorAll('[data-pl]').forEach(i => i.onchange = () => update(st => { st.produkLini[Number(i.dataset.pl)].pola = i.value.trim(); }));
  el.querySelector('#pw-sv').onclick = async () => { const v = el.querySelector('#pw').value; if (v.length < 4) { toast('Minimal 4 karakter', 'err'); return; } await setPassword(v); toast('Kata sandi diganti'); };
  el.querySelector('#dl').onclick = () => download(`studio-analis-cadangan-${today()}.json`, exportJson());
  el.querySelector('#up').onchange = async e => { const f = e.target.files[0]; if (!f) return; const text = await f.text(); modal('Pulihkan cadangan', '<p>Semua data di browser ini akan diganti isi file. Lanjutkan?</p>', [{ label: 'Batal' }, { label: 'Pulihkan', cls: 'primary', onClick: () => { try { importJson(text); toast('Dipulihkan'); ctx.rerender(); } catch (err) { toast(err.message, 'err'); } } }]); };
  el.querySelector('#rs').onclick = () => confirmBox('Semua data di browser ini dihapus dan kembali ke data awal. Yakin?', () => { resetAll(); ctx.rerender(); }, 'Atur ulang');
}
