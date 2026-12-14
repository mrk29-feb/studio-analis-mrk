import { getState, exportJson } from '../store.js?v=7';
import { kpiPeriode, tahapTerlemah, TAHAP, targetOf, statPosting, baselineIG, periodeAktif } from '../metrics.js?v=7';
import { esc, fmtNum, fmtTgl, fmtTglPendek, lineChart, copyText, download, today, diffDays } from '../util.js?v=7';
import { fmtKpi } from './rapor.js?v=7';
import { TAKTIK } from './strategi.js?v=7';
import { ringkasan } from './ekspor.js?v=7';
import * as dataView from './data.js?v=7';

const PENJELASAN = {
  jangkauan: 'Berapa orang yang melihat konten Anda per hari.',
  tertarik: 'Berapa orang yang ikut berinteraksi (suka, komentar, simpan, bagikan) per hari.',
  klik: 'Dari orang yang membuka profil, berapa persen yang mengetuk tautan ke lynk.',
  beli: 'Dari pengunjung lynk, berapa persen yang membeli.',
  novel: 'Dari pembaca bab 1, berapa persen yang lanjut ke bab 2.',
  katakunci: 'Rata-rata komentar berisi kata kunci per posting yang menawarkan produk.',
};

let pilih = null;

export function render(el, ctx) {
  const { list, cur } = periodeAktif();
  const tersedia = list.filter(x => diffDays(x.mulai, today()) >= 0);
  const p = tersedia.find(x => x.no === pilih) || cur;
  const idx = list.indexOf(p);
  let k = kpiPeriode(p);
  const prev = idx > 0 ? kpiPeriode(list[idx - 1]) : null;
  const base = baselineIG();
  let garisAwal = false;
  if (!k.ig && base) { garisAwal = true; k = { ...k, jangkauanHari: base.jangkauan / base.periode, akunHari: base.akunBerinteraksi / base.periode, klikPerProfil: base.kunjunganProfil ? base.klikTautan / base.kunjunganProfil : null }; }
  const { terlemah } = tahapTerlemah(k);
  const rows = statPosting(r => r.tanggal && diffDays(p.mulai, r.tanggal) >= 0 && diffDays(r.tanggal, p.akhir) >= 0).rows;
  const top = [...rows].sort((a, b) => (b.m.JANGKAUAN ?? b.m.TAYANGAN ?? 0) - (a.m.JANGKAUAN ?? a.m.TAYANGAN ?? 0)).slice(0, 5);

  el.innerHTML = `<div class="sec-head"><div><h1>Hasil</h1><div class="muted">${esc(p.label)} · ${fmtTgl(p.mulai)} – ${fmtTgl(p.akhir)}</div></div>
    <div class="row"><select id="per">${tersedia.map(x => `<option value="${x.no}" ${x === p ? 'selected' : ''}>${esc(x.label)} (${fmtTglPendek(x.mulai)}–${fmtTglPendek(x.akhir)})</option>`).join('')}</select></div></div>
  ${garisAwal ? `<div class="note info" style="margin-bottom:12px">Data akun minggu ini belum masuk; angka akun memakai garis awal ${fmtTgl(base.tanggalData)}. Masukkan data Minggu malam di bagian bawah.</div>` : ''}
  ${terlemah ? `<div class="card" style="border:2px solid var(--red);margin-bottom:14px"><h3>Yang paling perlu diperbaiki: ${esc(terlemah.nama)}</h3><div class="small">${esc(PENJELASAN[terlemah.key])} Sekarang ${fmtKpi(terlemah.kpi, terlemah.nilai)}, target ${fmtKpi(terlemah.kpi, terlemah.target)}.</div>
    <div class="small" style="margin-top:6px"><b>Taktik untuk tahap ini (jadi bahan rencana dari Ruang Analis):</b></div><ul class="small taktik">${(TAKTIK[terlemah.key]?.taktik || []).slice(0, 3).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
  <div class="kpis" id="kpis"></div>
  <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Konten terbaik periode ini</h3>${top.length ? `<table class="t"><tr><th>Konten</th><th class="num">Dijangkau</th><th class="num">Disimpan</th><th class="num">Kata kunci</th><th class="num">Klik</th></tr>${top.map(r => { const ep = r.brief.episode.find(e => String(e.no) === String(r.no)); return `<tr><td><b>${esc(r.brief.kampanye)}</b><div class="tiny muted">${fmtTglPendek(r.tanggal)} · ${esc(r.platform)} · ${esc((ep?.isi || ep?.hook || '').slice(0, 60))}</div></td><td class="num">${fmtNum(r.m.JANGKAUAN ?? r.m.TAYANGAN)}</td><td class="num">${fmtNum(r.m.SIMPAN)}</td><td class="num">${fmtNum(r.m.KOMENTAR_KATA_KUNCI)}</td><td class="num">${fmtNum(r.m.KLIK_TAUTAN)}</td></tr>`; }).join('')}</table>` : '<div class="empty">Belum ada hasil konten. Isi dari kartu di halaman Hari Ini.</div>'}</div>
    <div class="card" id="novel"></div></div>
  <div class="card" style="margin-top:14px"><div class="row between"><div><h3>Sesi Minggu malam</h3><div class="small muted">1) Masukkan data akun di bawah${getState().iklan?.mulai ? ' dan angka <a href="#" id="ke-iklan">Reels Iklan</a>' : ''} · 2) Salin ringkasan ke chat Ruang Analis · 3) Tempel balik rencana di Minggu Ini.</div></div>
    <div class="row"><button class="btn primary" id="cp">Salin ringkasan untuk chat</button><button class="btn" id="dl">💾 Cadangan</button></div></div></div>
  <details class="box" style="margin-top:14px" id="dm"><summary>📥 Masukkan data akun (Insight IG, lynk, KaryaKarsa)</summary><div id="data-in" style="margin-top:10px"></div></details>
  <p class="small" style="margin-top:14px"><a href="#" id="lanjut">Lihat analisis lengkap →</a></p>`;
  el.querySelector('#per').onchange = e => { pilih = Number(e.target.value); ctx.rerender(); };
  el.querySelector('#cp').onclick = () => copyText(ringkasan(p));
  el.querySelector('#dl').onclick = () => download(`studio-analis-cadangan-${today()}.json`, exportJson());
  el.querySelector('#ke-iklan')?.addEventListener('click', e => { e.preventDefault(); ctx.go('iklan'); });
  el.querySelector('#lanjut').onclick = e => { e.preventDefault(); ctx.go('analisis'); };
  const kp = el.querySelector('#kpis');
  for (const t of TAHAP) {
    const v = k[t.kpi], tg = targetOf(t.kpi), pv = prev ? prev[t.kpi] : null;
    const capai = v != null && tg ? Math.min(1, v / tg) : 0;
    let delta = '';
    if (v != null && pv != null && pv !== 0 && !garisAwal) { const d = (v - pv) / pv; delta = `<span class="delta ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(d) * 100, 0)}%</span>`; }
    kp.insertAdjacentHTML('beforeend', `<div class="kpi ${terlemah?.key === t.key ? 'weak' : ''}" title="${esc(PENJELASAN[t.key])}"><div class="lbl">${esc(t.nama)}</div><div class="val">${fmtKpi(t.kpi, v)}</div><div class="sub">target ${fmtKpi(t.kpi, tg)} ${delta}</div><div class="progress"><span style="width:${Math.round(capai * 100)}%"></span></div></div>`);
  }
  // novel
  const s = getState();
  const nv = el.querySelector('#novel');
  const perNovel = {};
  for (const d of s.data.kk) if (!perNovel[d.novelId] || perNovel[d.novelId].tanggalData < d.tanggalData) perNovel[d.novelId] = d;
  const novels = Object.values(perNovel);
  if (!novels.length) nv.innerHTML = '<h3>Pembaca novel</h3><div class="empty">Belum ada data KaryaKarsa.</div>';
  else {
    const maxBab = Math.max(...novels.map(n => n.bab.length));
    const labels = Array.from({ length: Math.min(maxBab, 25) }, (_, i) => String(i + 1));
    nv.innerHTML = lineChart(novels.map(n => { const b1 = n.bab.find(b => b.no === 1)?.dilihat; return { name: n.novelId, values: labels.map((_, i) => { const b = n.bab.find(x => x.no === i + 1); return b && b1 ? b.dilihat / b1 * 100 : null; }) }; }), labels, { title: 'Pembaca per bab (% dari bab 1)', yFmt: v => fmtNum(v) + '%' });
  }
  dataView.render(el.querySelector('#data-in'), { ...ctx, params: {}, rerender: ctx.rerender });
}
