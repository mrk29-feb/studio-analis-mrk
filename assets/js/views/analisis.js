import { getState, update, periodeList, periodeOf } from '../store.js?v=3';
import { kpiPeriode, tahapTerlemah, TAHAP, targetOf, statPosting, saranPola, metrikUtama, periodeAktif } from '../metrics.js?v=3';
import { polaKode, METRIK_LAPOR } from '../blocks.js?v=3';
import { esc, fmtNum, fmtPct, fmtTgl, fmtTglPendek, lineChart, today, uid, toast, diffDays } from '../util.js?v=3';
import { modal, confirmBox, subTabs } from '../ui.js?v=3';
import { fmtKpi } from './rapor.js?v=3';
import { TAKTIK } from './strategi.js?v=3';

let sub = 'corong';
let urut = 'TAYANGAN';

export function render(el, ctx) {
  if (ctx.params.tab) sub = ctx.params.tab;
  el.innerHTML = `<div class="sec-head"><div><h1>Analisis</h1><div class="muted">Berbasis aturan, tanpa AI. Penilaian akhir tetap di sesi mingguan Ruang Analis.</div></div></div>`;
  subTabs(el, [['corong', 'Corong per periode'], ['pola', 'Pola & peran'], ['posting', 'Semua posting'], ['eksperimen', 'Eksperimen'], ['novel', 'Novel']], sub, k => { sub = k; ctx.rerender(); });
  const box = document.createElement('div'); el.appendChild(box);
  ({ corong, pola, posting, eksperimen, novel })[sub](box, ctx);
}

function corong(box) {
  const list = periodeList().filter(p => diffDays(p.mulai, today()) >= 0);
  const rows = list.map(p => ({ p, k: kpiPeriode(p) }));
  box.innerHTML = `<div class="card"><div class="tbl-wrap"><table class="t"><tr><th>Periode</th>${TAHAP.map(t => `<th class="num">${esc(t.nama)}</th>`).join('')}<th class="num">Penjualan</th><th>Terlemah</th></tr>
    ${rows.map(({ p, k }) => { const w = tahapTerlemah(k).terlemah; return `<tr><td><b>${esc(p.label)}</b><div class="tiny muted">${fmtTglPendek(p.mulai)}–${fmtTglPendek(p.akhir)}</div></td>${TAHAP.map(t => `<td class="num">${fmtKpi(t.kpi, k[t.kpi])}</td>`).join('')}<td class="num">${k.penjualan != null ? 'Rp' + fmtNum(k.penjualan) : '–'}</td><td>${w ? `<span class="chip err">${esc(w.nama)}</span>` : '–'}</td></tr>`; }).join('')}
    <tr><td class="muted">Target</td>${TAHAP.map(t => `<td class="num muted">${fmtKpi(t.kpi, targetOf(t.kpi))}</td>`).join('')}<td></td><td></td></tr></table></div>
    <p class="small muted">Angka akun per hari agar periode dengan panjang berbeda bisa dibandingkan. Periode 0 memakai data Insight yang ikut mencakup hari sebelum 10 Des.</p></div>
    <div class="grid g2" style="margin-top:14px"><div class="card">${lineChart([{ name: 'Terjangkau/hari', values: rows.map(r => r.k.jangkauanHari) }, { name: 'Tertarik/hari', values: rows.map(r => r.k.akunHari) }], rows.map(r => `P${r.p.no}`), { title: 'Jangkauan & keterlibatan per hari' })}</div>
    <div class="card">${lineChart([{ name: 'Klik ÷ kunjungan profil', values: rows.map(r => r.k.klikPerProfil != null ? r.k.klikPerProfil * 100 : null) }, { name: 'Bab 1→2', values: rows.map(r => r.k.bab12 != null ? r.k.bab12 * 100 : null) }, { name: 'Beli ÷ kunjungan lynk', values: rows.map(r => r.k.beliPerKunjungan != null ? r.k.beliPerKunjungan * 100 : null) }], rows.map(r => `P${r.p.no}`), { title: 'Konversi (%)', yFmt: v => fmtNum(v, 0) + '%' })}</div></div>`;
}

function grupTabel(arr, judul) {
  if (!arr.length) return '';
  return `<div class="card"><h3>${esc(judul)}</h3><div class="tbl-wrap"><table class="t"><tr><th>${esc(judul)}</th><th class="num">n</th>${['TAYANGAN', 'JANGKAUAN', 'SIMPAN', 'BAGIKAN', 'KOMENTAR_KATA_KUNCI', 'KUNJUNGAN_PROFIL', 'KLIK_TAUTAN', 'PENGIKUT_BARU'].map(m => `<th class="num">${esc(m.toLowerCase().replace(/_/g, ' '))}</th>`).join('')}</tr>
    ${arr.sort((a, b) => b.n - a.n).map(g => `<tr><td><b>${esc(g.k)}</b></td><td class="num">${g.n}${g.n < 3 ? ' <span class="chip warn">kecil</span>' : ''}</td>${['TAYANGAN', 'JANGKAUAN', 'SIMPAN', 'BAGIKAN', 'KOMENTAR_KATA_KUNCI', 'KUNJUNGAN_PROFIL', 'KLIK_TAUTAN', 'PENGIKUT_BARU'].map(m => `<td class="num">${fmtNum(g.avg[m], 1)}</td>`).join('')}</tr>`).join('')}</table></div></div>`;
}

function pola(box) {
  const st = statPosting();
  if (!st.rows.length) { box.innerHTML = `<div class="empty">Belum ada LAPOR. Statistik pola muncul setelah blok LAPOR-INTEL ditempel di Data Masuk.</div>`; return; }
  const sp = saranPola();
  box.innerHTML = `<div class="note info" style="margin-bottom:12px">Rata-rata per posting. Grup dengan n &lt; 3 belum layak disimpulkan. Ukuran utama: hiburan = bagikan, jembatan = komentar kata kunci, jualan = klik tautan.</div>
  <div class="card" style="margin-bottom:14px"><h3>Saran status pola</h3><table class="t"><tr><th>Pola</th><th class="num">Posting</th><th>Ukuran</th><th class="num">vs rata-rata peran</th><th>Saran</th></tr>${sp.map(x => `<tr><td><b>${esc(x.kode)}</b></td><td class="num">${x.n}</td><td class="small">${esc((x.metrik || '-').toLowerCase().replace(/_/g, ' '))}</td><td class="num">${x.rasio != null ? Math.round(x.rasio * 100) + '%' : '–'}</td><td>${esc(x.saran)}</td></tr>`).join('')}</table></div>
  <div class="grid">${grupTabel(st.peran, 'Peran')}${grupTabel(st.pola, 'Pola')}${grupTabel(st.sisi, 'Sisi')}${grupTabel(st.format, 'Format/platform')}${grupTabel(st.jam, 'Jam terbit')}</div>`;
}

function posting(box, ctx) {
  const st = statPosting();
  if (!st.rows.length) { box.innerHTML = `<div class="empty">Belum ada LAPOR.</div>`; return; }
  const rows = [...st.rows].sort((a, b) => (b.m[urut] ?? -1) - (a.m[urut] ?? -1));
  box.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="small">Urutkan:</span><select id="u">${METRIK_LAPOR.map(m => `<option ${m === urut ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
  <div class="card tbl-wrap"><table class="t"><tr><th>ID</th><th>Tanggal</th><th>Format</th><th>Peran</th><th>Pola</th><th>Hook</th>${['TAYANGAN', 'JANGKAUAN', 'SIMPAN', 'BAGIKAN', 'KOMENTAR_KATA_KUNCI', 'KUNJUNGAN_PROFIL', 'KLIK_TAUTAN'].map(m => `<th class="num">${esc(m.toLowerCase().replace(/_/g, ' '))}</th>`).join('')}<th></th></tr>
  ${rows.map((r, i) => { const ep = r.brief.episode.find(e => String(e.no) === String(r.no)); return `<tr><td><b>${esc(r.brief.id)}</b> · ${esc(r.no)}</td><td>${r.tanggal ? fmtTglPendek(r.tanggal) : '–'}</td><td>${esc(r.platform)}</td><td><span class="chip ${esc(r.brief.peran)}">${esc(r.brief.peran)}</span></td><td>${esc(polaKode(r.brief) || '-')}</td>
    <td class="small">${esc(ep?.hook || '')}</td>${['TAYANGAN', 'JANGKAUAN', 'SIMPAN', 'BAGIKAN', 'KOMENTAR_KATA_KUNCI', 'KUNJUNGAN_PROFIL', 'KLIK_TAUTAN'].map(m => `<td class="num">${fmtNum(r.m[m])}</td>`).join('')}
    <td>${ep?.hook && ep.hook !== '-' ? `<button class="btn small" data-h="${i}">→ bank hook</button>` : ''}</td></tr>`; }).join('')}</table></div>`;
  box.querySelector('#u').onchange = e => { urut = e.target.value; ctx.rerender(); };
  box.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const r = rows[Number(b.dataset.h)]; const ep = r.brief.episode.find(e => String(e.no) === String(r.no)); update(st => st.hook.push({ id: uid(), teks: ep.hook, pola: polaKode(r.brief), sisi: r.brief.sisi, sumber: `${r.brief.id} · ${r.tanggal || ''}`, catatan: `Tayangan ${r.m.TAYANGAN ?? '-'}, jangkauan ${r.m.JANGKAUAN ?? '-'}` })); toast('Hook disimpan ke bank'); });
}

function eksperimen(box, ctx) {
  const s = getState();
  const { cur } = periodeAktif();
  box.innerHTML = `<div class="row between" style="margin-bottom:10px"><div class="muted small">Satu eksperimen per minggu, satu variabel, diarahkan ke tahap terlemah. Hasil dinilai di sesi Minggu malam.</div><button class="btn primary" id="add">+ Eksperimen</button></div>
  ${!s.eksperimen.length ? '<div class="empty">Belum ada eksperimen.</div>' : `<div class="tbl-wrap card"><table class="t"><tr><th>Periode</th><th>Tahap</th><th>Hipotesis</th><th>Variabel</th><th>Brief</th><th>Hasil</th><th>Keputusan</th><th></th></tr>
  ${[...s.eksperimen].sort((a, b) => b.periode - a.periode).map(x => `<tr><td>P${x.periode}</td><td><span class="chip">${esc(TAKTIK[x.tahap]?.nama || x.tahap)}</span></td><td>${esc(x.hipotesis)}</td><td class="small">${esc(x.variabel)}: ${esc(x.dari)} → ${esc(x.ke)}</td><td>${esc(x.brief || '-')}</td><td class="small">${esc(x.hasil || '-')}</td><td>${x.keputusan ? `<span class="chip ${x.keputusan === 'pertahankan' ? 'ok' : x.keputusan === 'kembalikan' ? 'err' : 'warn'}">${esc(x.keputusan)}</span>` : '<span class="chip rencana">berjalan</span>'}</td>
  <td><div class="row"><button class="btn small" data-ed="${x.id}">Ubah</button><button class="btn small ghost" data-del="${x.id}">Hapus</button></div></td></tr>`).join('')}</table></div>`}`;
  const form = (x) => {
    const e = x || { id: uid(), periode: cur.no, tahap: ctx.params.tahap || 'jangkauan', hipotesis: '', variabel: 'hook', dari: '', ke: '', brief: '', hasil: '', keputusan: '' };
    const body = document.createElement('div');
    body.innerHTML = `<div class="form-grid"><label class="f">Periode<input name="periode" type="number" value="${e.periode}"></label>
      <label class="f">Tahap<select name="tahap">${Object.entries(TAKTIK).map(([k, v]) => `<option value="${k}" ${e.tahap === k ? 'selected' : ''}>${esc(v.nama)}</option>`).join('')}</select></label>
      <label class="f full">Hipotesis<input name="hipotesis" value="${esc(e.hipotesis)}" placeholder="Hook berupa pertanyaan menaikkan jangkauan Reels hiburan"></label>
      <label class="f">Variabel<select name="variabel">${['hook', 'jam terbit', 'format', 'varian reels', 'CTA', 'kata kunci', 'penawaran/harga', 'urutan lynk', 'lainnya'].map(v => `<option ${e.variabel === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f">Brief terkait<input name="brief" value="${esc(e.brief)}" placeholder="008"></label>
      <label class="f">Dari<input name="dari" value="${esc(e.dari)}"></label><label class="f">Ke<input name="ke" value="${esc(e.ke)}"></label>
      <label class="f full">Hasil<textarea name="hasil" style="min-height:70px">${esc(e.hasil)}</textarea></label>
      <label class="f">Keputusan<select name="keputusan"><option value="">(berjalan)</option>${['pertahankan', 'kembalikan', 'uji ulang'].map(v => `<option ${e.keputusan === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>`;
    modal(x ? 'Ubah eksperimen' : 'Eksperimen baru', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
      const f = Object.fromEntries([...body.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]));
      f.periode = Number(f.periode);
      const lain = s.eksperimen.find(o => o.id !== e.id && o.periode === f.periode && !o.keputusan);
      if (lain && !f.keputusan) toast('Sudah ada eksperimen berjalan di periode ini. Satu variabel per minggu.', 'err');
      update(st => { const i = st.eksperimen.findIndex(o => o.id === e.id); const v = { ...e, ...f }; if (i >= 0) st.eksperimen[i] = v; else st.eksperimen.push(v); });
      ctx.rerender();
    } }]);
  };
  box.querySelector('#add').onclick = () => form(null);
  if (ctx.params.tahap) form(null);
  box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => form(s.eksperimen.find(x => x.id === b.dataset.ed)));
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus eksperimen ini?', () => { update(st => { st.eksperimen = st.eksperimen.filter(x => x.id !== b.dataset.del); }); ctx.rerender(); }, 'Hapus'));
}

function novel(box, ctx) {
  const s = getState();
  const ids = [...new Set(s.data.kk.map(d => d.novelId))];
  if (!ids.length) { box.innerHTML = `<div class="empty">Belum ada data KaryaKarsa.</div>`; return; }
  box.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="small">Novel aktif (dipakai di rapor):</span><select id="na" style="max-width:220px">${ids.map(i => `<option ${i === s.config.novelAktif ? 'selected' : ''}>${esc(i)}</option>`).join('')}</select><input id="na-baru" placeholder="atau NOVEL_ID baru" style="max-width:200px"><button class="btn small" id="set">Tetapkan</button></div><div id="nv"></div>`;
  box.querySelector('#set').onclick = () => { const v = (box.querySelector('#na-baru').value.trim() || box.querySelector('#na').value).toUpperCase(); update(st => { st.config.novelAktif = v; }); toast(`Novel aktif: ${v}`); ctx.rerender(); };
  const nv = box.querySelector('#nv');
  for (const id of ids) {
    const snaps = s.data.kk.filter(d => d.novelId === id).sort((a, b) => a.tanggalData.localeCompare(b.tanggalData));
    const last = snaps[snaps.length - 1];
    const labels = last.bab.map(b => String(b.no));
    const series = snaps.slice(-4).map(sn => ({ name: fmtTglPendek(sn.tanggalData), values: last.bab.map(b => sn.bab.find(x => x.no === b.no)?.dilihat ?? null) }));
    const rows = last.bab.map((b, i) => { const prev = i > 0 ? last.bab[i - 1] : null; return { ...b, lanjut: prev?.dilihat ? b.dilihat / prev.dilihat : null }; });
    const awal = rows.filter((r, i) => i > 0 && r.lanjut != null && r.no <= 5);
    const terburuk = [...awal].sort((a, b) => a.lanjut - b.lanjut)[0];
    const hilang = awal.map(r => ({ r, n: (last.bab[last.bab.indexOf(last.bab.find(x => x.no === r.no)) - 1]?.dilihat || 0) - (r.dilihat || 0) })).sort((a, b) => b.n - a.n)[0];
    nv.insertAdjacentHTML('beforeend', `<div class="card" style="margin-bottom:14px"><div class="row between"><h3>${esc(id)}${id === s.config.novelAktif ? ' <span class="chip ok">aktif</span>' : ''}</h3><span class="small muted">${snaps.length} data · terakhir ${fmtTgl(last.tanggalData)}</span></div>
      <div class="grid g2"><div>${lineChart(series, labels, { title: 'Pembaca per bab (beberapa data terakhir)' })}</div>
      <div><table class="t"><tr><th>Bab</th><th>Judul</th><th class="num">Dilihat</th><th class="num">Lanjut dari bab sebelumnya</th></tr>${rows.map(r => `<tr><td>${r.no}</td><td class="small">${esc(r.judul)}</td><td class="num">${fmtNum(r.dilihat)}</td><td class="num">${r.lanjut != null ? fmtPct(r.lanjut, 0) : '–'}</td></tr>`).join('')}</table>
      ${hilang && hilang.n > 0 ? `<div class="note warn" style="margin-top:8px">Kehilangan pembaca terbanyak: bab ${hilang.r.no - 1}→${hilang.r.no} (−${fmtNum(hilang.n)} pembaca).${terburuk && terburuk !== hilang.r ? ` Persentase lanjut terendah: bab ${terburuk.no - 1}→${terburuk.no} (${fmtPct(terburuk.lanjut, 0)}).` : ''}</div>` : ''}</div></div></div>`);
  }
}
