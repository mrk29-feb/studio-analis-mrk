import { getState, update } from '../store.js?v=2';
import { previewBlocks, simpanBlocks } from '../importer.js?v=2';
import { esc, copyText, today, addDays, diffDays, fmtTgl, toast, uid, HARI_PENDEK, weekdayIdx } from '../util.js?v=2';
import { modal, confirmBox, subTabs } from '../ui.js?v=2';

let sub = 'momen';
let rentang = 45;

export function promptTren({ n = 8, sisi = 'keduanya', hari = 30 } = {}) {
  const s = getState();
  const t = today();
  const momen = s.momen.filter(m => diffDays(t, m.tanggal) >= 0 && diffDays(m.tanggal, addDays(t, hari)) >= 0 && !/Awal bulan|tanggal tua|Gajian|kembar/i.test(m.nama));
  const pola = s.pola.filter(p => p.status !== 'pensiun');
  return `Kamu analis tren konten media sosial Indonesia. Gunakan pencarian web untuk menemukan tren yang SEDANG berjalan (7–14 hari terakhir) dan momen ${hari} hari ke depan di Instagram Reels, TikTok, dan Threads Indonesia.

KONTEKS AKUN
@littlefindsbylia: konten faceless berupa komik "Kos Tanggal Tua" bergaya flat cartoon, lucu tapi tidak berlebihan.
- Sisi Pipit (keluarga di kampung): Pipit (8 th), Bu Sigap, Mbah Kapan. Audiens: orang tua. Produk: worksheet dan game edukasi anak.
- Sisi kos: Dodo (24, karyawan baru, panikan, suka belanja impulsif), Tata (25, tenang, perhitungan), Pak RT (kucing oranye, tidak pernah bicara), Bu Tagih, Pak Irit. Audiens: dewasa muda. Produk: novel romance byLia.
Fokus sisi untuk riset ini: ${sisi}.

BATASAN
Tanpa konten dewasa, tanpa politik/SARA, tanpa merek nyata di dalam cerita, anak tidak menampilkan wajah. Konten HIBURAN, bukan promosi produk.

POLA YANG DIPAKAI
${pola.map(p => `- ${p.kode} ${p.nama}: ${p.aturan}`).join('\n')}

MOMEN TERCATAT DALAM RENTANG
${momen.length ? momen.map(m => `- ${m.tanggal}: ${m.nama}${m.perkiraan ? ' (perkiraan, cek ulang)' : ''}`).join('\n') : '- (tidak ada)'}

TUGAS
Beri ${n} ide konten hiburan yang menunggangi tren atau momen NYATA dan cocok dengan dunia Kos Tanggal Tua. Setiap ide wajib menyertakan tautan sumber yang membuktikan trennya nyata. Jangan mengarang tren; kalau ragu, jangan dimasukkan. Utamakan format yang mudah dijadikan Reels pendek.

Keluarkan HANYA blok berikut dalam satu blok kode, tanpa penjelasan:
===TREN v1===
TANGGAL: ${t}
IDE: <judul ide singkat> | <pipit atau kos> | hiburan | <kode pola atau -> | <alasan tren dalam satu kalimat> | <tautan sumber> | <tanggal relevan YYYY-MM-DD atau ->
===AKHIR-TREN===
Aturan: jangan memakai tanda "|" di dalam teks.`;
}

export function render(el, ctx) {
  el.innerHTML = `<div class="sec-head"><div><h1>Radar Tren</h1><div class="muted">Bahan konten hiburan: kalender momen + riset tren lewat Gemini (pencarian web), hasil ditempel balik.</div></div></div>`;
  subTabs(el, [['momen', 'Kalender momen'], ['riset', 'Riset tren'], ['ide', 'Bank ide']], sub, k => { sub = k; ctx.rerender(); });
  const box = document.createElement('div'); el.appendChild(box);
  ({ momen, riset, ide })[sub](box, ctx);
}

function momen(box, ctx) {
  const s = getState();
  const t = today();
  const list = s.momen.map((m, i) => ({ m, i })).filter(({ m }) => diffDays(addDays(t, -1), m.tanggal) >= 0 && diffDays(m.tanggal, addDays(t, rentang)) >= 0);
  box.innerHTML = `<div class="row between" style="margin-bottom:10px"><div class="row"><span class="small">Tampilkan</span><select id="r">${[14, 30, 45, 90, 180, 365].map(v => `<option ${v === rentang ? 'selected' : ''} value="${v}">${v} hari ke depan</option>`).join('')}</select></div><button class="btn primary" id="add">+ Momen</button></div>
  <div class="card tbl-wrap"><table class="t"><tr><th>Tanggal</th><th>Momen</th><th>Jenis</th><th>Sisi</th><th>Ide awal</th><th></th></tr>
  ${list.map(({ m, i }) => `<tr><td>${HARI_PENDEK[weekdayIdx(m.tanggal)]}, ${fmtTgl(m.tanggal)}<div class="tiny muted">${diffDays(t, m.tanggal) === 0 ? 'hari ini' : diffDays(t, m.tanggal) + ' hari lagi'}</div></td><td><b>${esc(m.nama)}</b>${m.perkiraan ? ' <span class="chip warn">perkiraan</span>' : ''}</td><td class="small">${esc(m.jenis)}</td><td class="small">${esc(m.sisi)}</td><td class="small">${esc(m.ide || '')}</td>
    <td><div class="row"><button class="btn small" data-b="${i}">+ Brief hiburan</button><button class="btn small ghost" data-del="${i}">Hapus</button></div></td></tr>`).join('')}</table></div>
  <p class="small muted">Tanggal bertanda "perkiraan" (kalender Hijriah, libur sekolah per daerah) perlu dicek ulang mendekati harinya.</p>`;
  box.querySelector('#r').onchange = e => { rentang = Number(e.target.value); ctx.rerender(); };
  box.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const m = s.momen[Number(b.dataset.b)]; ctx.go('kalender', { baru: { peran: 'hiburan', sisi: m.sisi === 'pipit' ? 'pipit' : 'kos', segmen: 'komik', kampanye: m.nama, tujuan: `Konten hiburan momen ${m.nama}`, pola: m.sisi === 'pipit' ? '' : 'P-03 Tanggal tua relatable', format: 'reels', jam: m.sisi === 'pipit' ? '15.00–18.00' : '19.00–21.00', episode: [{ no: '1', tanggal: m.tanggal, hook: '', isi: m.ide || m.nama, format: 'reels' }] } }); });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus momen ini?', () => { update(st => st.momen.splice(Number(b.dataset.del), 1)); ctx.rerender(); }, 'Hapus'));
  box.querySelector('#add').onclick = () => {
    const body = document.createElement('div');
    body.innerHTML = `<div class="form-grid"><label class="f">Tanggal<input type="date" name="tanggal" value="${today()}"></label><label class="f">Nama<input name="nama"></label>
      <label class="f">Jenis<select name="jenis">${['belanja', 'keuangan', 'sekolah', 'keluarga', 'hari besar', 'literasi', 'tren'].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label class="f">Sisi<select name="sisi"><option>semua</option><option>pipit</option><option>kos</option></select></label><label class="f full">Ide awal<input name="ide"></label>
      <label class="f"><span><input type="checkbox" name="perkiraan" style="width:auto"> Tanggal perkiraan</span></label></div>`;
    modal('Momen baru', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
      const g = n => body.querySelector(`[name="${n}"]`);
      if (!g('nama').value.trim()) return false;
      update(st => { st.momen.push({ tanggal: g('tanggal').value, nama: g('nama').value.trim(), jenis: g('jenis').value, sisi: g('sisi').value, ide: g('ide').value.trim(), perkiraan: g('perkiraan').checked }); st.momen.sort((a, b) => a.tanggal.localeCompare(b.tanggal)); });
      ctx.rerender();
    } }]);
  };
}

function riset(box, ctx) {
  box.innerHTML = `<div class="grid g2"><div class="card"><h3>1 · Buat prompt</h3><div class="form-grid">
      <label class="f">Jumlah ide<select id="n">${[5, 8, 10].map(v => `<option ${v === 8 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f">Fokus sisi<select id="s"><option>keduanya</option><option>pipit</option><option>kos</option></select></label>
      <label class="f">Rentang momen<select id="h"><option value="14">14 hari</option><option value="30" selected>30 hari</option><option value="60">60 hari</option></select></label></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="cp">Salin prompt</button><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener">Buka Gemini ↗</a></div>
      <p class="small muted">Di Gemini, pastikan pencarian web aktif (mis. mode Deep Research atau model dengan Google Search).</p>
      <details class="box"><summary>Lihat prompt</summary><pre class="block" id="pv"></pre></details></div>
    <div class="card"><h3>2 · Tempel hasil ===TREN===</h3><textarea id="ans" class="mono" style="min-height:200px"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" id="go">Simpan ide</button></div></div></div>`;
  const upd = () => { box.querySelector('#pv').textContent = promptTren({ n: Number(box.querySelector('#n').value), sisi: box.querySelector('#s').value, hari: Number(box.querySelector('#h').value) }); };
  box.querySelectorAll('select').forEach(x => x.onchange = upd); upd();
  box.querySelector('#cp').onclick = () => { upd(); copyText(box.querySelector('#pv').textContent); };
  box.querySelector('#go').onclick = () => {
    const items = previewBlocks(box.querySelector('#ans').value).filter(r => r.type === 'TREN');
    if (!items.length) { toast('Blok ===TREN v1=== tidak ditemukan', 'err'); return; }
    const pesan = simpanBlocks(items);
    toast(pesan.join(' ')); sub = 'ide'; ctx.rerender();
  };
}

function ide(box, ctx) {
  const s = getState();
  const list = [...s.tren].sort((a, b) => (a.status === 'baru' ? 0 : 1) - (b.status === 'baru' ? 0 : 1) || String(b.tanggal).localeCompare(String(a.tanggal)));
  box.innerHTML = !list.length ? `<div class="empty">Belum ada ide. Jalankan riset tren dulu.</div>` : `<div class="card tbl-wrap"><table class="t"><tr><th>Ide</th><th>Sisi</th><th>Pola</th><th>Alasan & sumber</th><th>Tanggal relevan</th><th>Status</th><th></th></tr>
  ${list.map(x => `<tr><td><b>${esc(x.judul)}</b><div class="tiny muted">riset ${fmtTgl(x.tanggal)}</div></td><td>${esc(x.sisi)}</td><td>${esc(x.pola || '-')}</td><td class="small">${esc(x.alasan)} ${x.sumber && /^https?:/.test(x.sumber) ? `<a href="${esc(x.sumber)}" target="_blank" rel="noopener">sumber ↗</a>` : `<span class="chip err">tanpa sumber</span>`}</td>
    <td>${x.tanggalRelevan ? fmtTgl(x.tanggalRelevan) : '–'}</td><td><span class="chip ${x.status === 'dipakai' ? 'ok' : x.status === 'dibuang' ? 'batal' : 'warn'}">${esc(x.status)}</span></td>
    <td><div class="row"><button class="btn small primary" data-b="${x.id}">Jadikan brief</button><button class="btn small ghost" data-x="${x.id}">Buang</button></div></td></tr>`).join('')}</table></div>
  <p class="small muted">Ide tanpa tautan sumber jangan dipakai sebelum dicek sendiri: bisa jadi tren karangan.</p>`;
  box.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
    const x = s.tren.find(t => t.id === b.dataset.b);
    update(() => { x.status = 'dipakai'; });
    const pola = s.pola.find(p => p.kode === (x.pola || '').toUpperCase());
    ctx.go('kalender', { baru: { peran: 'hiburan', segmen: 'komik', sisi: x.sisi === 'pipit' ? 'pipit' : 'kos', kampanye: 'Tren', tujuan: x.judul, pola: pola ? `${pola.kode} ${pola.nama}` : '', format: 'reels', jam: x.sisi === 'pipit' ? '15.00–18.00' : '19.00–21.00', episode: [{ no: '1', tanggal: x.tanggalRelevan && diffDays(today(), x.tanggalRelevan) >= 0 ? x.tanggalRelevan : addDays(today(), 1), hook: '', isi: `${x.judul} — ${x.alasan}`, format: 'reels' }] } });
  });
  box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { update(st => { st.tren.find(t => t.id === b.dataset.x).status = 'dibuang'; }); ctx.rerender(); });
}
