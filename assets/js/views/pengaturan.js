import { getState, update, setPassword, resetAll } from '../store.js';
import { liniProduk } from '../metrics.js';
import { esc, toast } from '../util.js';
import { modal, confirmBox } from '../ui.js';

export function render(el, ctx) {
  const s = getState();
  const t = s.config.target;
  el.innerHTML = `<div class="sec-head"><div><h1>Pengaturan</h1></div></div>
  <div class="grid g2">
    <div class="card"><h3>Target corong</h3><p class="small muted">Target arah, bukan target pendapatan. Disesuaikan setelah dua minggu data.</p><div class="form-grid">
      <label class="f">Akun terjangkau per 30 hari<input data-t="jangkauan30" value="${t.jangkauan30}"></label>
      <label class="f">Akun berinteraksi per 30 hari<input data-t="akun30" value="${t.akun30}"></label>
      <label class="f">Klik ÷ kunjungan profil (%)<input data-t="klikPerProfil" data-pct value="${t.klikPerProfil * 100}"></label>
      <label class="f">Beli ÷ kunjungan lynk (%)<input data-t="beliPerKunjungan" data-pct value="${t.beliPerKunjungan * 100}"></label>
      <label class="f">Novel bab 1→2 (%)<input data-t="bab12" data-pct value="${t.bab12 * 100}"></label>
      <label class="f">Komentar kata kunci per posting jembatan<input data-t="komentarKataKunci" value="${t.komentarKataKunci}"></label></div></div>
    <div class="card"><h3>Umum</h3><div class="form-grid">
      <label class="f">Tanggal mulai Periode 0<input type="date" id="pm" value="${esc(s.config.periodeMulai)}"></label>
      <label class="f">Novel aktif (NOVEL_ID)<input id="na" value="${esc(s.config.novelAktif || '')}"></label>
      <label class="f full">Platform (pisahkan koma) — tambah YouTube dll. di sini<input id="pl" value="${esc(s.config.platform.join(', '))}"></label>
      <label class="f full">Lini penjualan (pisahkan koma)<input id="ln" value="${esc(s.config.lini.join(', '))}"></label></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="sv">Simpan</button></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Pengelompokan produk ke lini</h3><p class="small muted">Nama produk lynk dicocokkan ke pola (kata dipisah <code>|</code>, tidak peka huruf besar). Yang tidak cocok masuk <b>resale</b>.</p>
    <table class="t" id="pl-t"><tr><th>Pola nama produk</th><th>Lini</th><th></th></tr>${s.produkLini.map((r, i) => `<tr><td><input data-pl="${i}" data-k="pola" value="${esc(r.pola)}"></td><td><select data-pl="${i}" data-k="lini">${s.config.lini.map(l => `<option ${r.lini === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></td><td><button class="btn small ghost" data-rm="${i}">Hapus</button></td></tr>`).join('')}</table>
    <div class="row" style="margin-top:8px"><button class="btn small" id="add-pl">+ Aturan</button></div>
    ${s.katalogLynk?.length ? `<details class="box" style="margin-top:10px"><summary>Uji terhadap katalog lynk (${s.katalogLynk.length} produk)</summary><table class="t">${s.katalogLynk.map(p => `<tr><td>${esc(p.nama)}</td><td>${esc(liniProduk(p.nama))}</td></tr>`).join('')}</table></details>` : ''}</div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Kata sandi</h3><div class="row"><input type="password" id="pw" placeholder="Kata sandi baru" style="max-width:240px"><button class="btn" id="pw-sv">Ganti</button></div></div>
    <div class="card"><h3>Atur ulang</h3><p class="small muted">Menghapus semua data di browser ini dan kembali ke data awal 10 Des. Unduh cadangan dulu.</p><button class="btn danger" id="rs">Atur ulang data</button></div>
  </div>
  <p class="small muted" style="margin-top:14px">Studio Analis v1.0 · format blok v1.4 · tanpa AI · data hanya di browser.</p>`;
  el.querySelectorAll('[data-t]').forEach(i => i.onchange = () => { const v = Number(i.value.replace(',', '.')); if (!Number.isFinite(v)) return; update(st => { st.config.target[i.dataset.t] = i.hasAttribute('data-pct') ? v / 100 : v; }); toast('Target disimpan'); });
  el.querySelector('#sv').onclick = () => { update(st => { st.config.periodeMulai = el.querySelector('#pm').value || st.config.periodeMulai; st.config.novelAktif = el.querySelector('#na').value.trim().toUpperCase(); st.config.platform = el.querySelector('#pl').value.split(',').map(x => x.trim()).filter(Boolean); st.config.lini = el.querySelector('#ln').value.split(',').map(x => x.trim()).filter(Boolean); }); toast('Pengaturan disimpan'); ctx.rerender(); };
  el.querySelectorAll('[data-pl]').forEach(i => i.onchange = () => update(st => { st.produkLini[Number(i.dataset.pl)][i.dataset.k] = i.value.trim(); }));
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { update(st => st.produkLini.splice(Number(b.dataset.rm), 1)); ctx.rerender(); });
  el.querySelector('#add-pl').onclick = () => { update(st => st.produkLini.push({ pola: '', lini: st.config.lini[0] })); ctx.rerender(); };
  el.querySelector('#pw-sv').onclick = async () => { const v = el.querySelector('#pw').value; if (v.length < 4) { toast('Minimal 4 karakter', 'err'); return; } await setPassword(v); toast('Kata sandi diganti'); el.querySelector('#pw').value = ''; };
  el.querySelector('#rs').onclick = () => confirmBox('Semua data di browser ini akan dihapus. Yakin?', () => { resetAll(); toast('Data diatur ulang'); ctx.rerender(); }, 'Atur ulang');
}
