import { getState, update, periodeList, semuaItem, laneOf } from '../store.js?v=5';
import { kpiPeriode, tahapTerlemah, TAHAP, targetOf, catatanOtomatis, statPosting, baselineIG, periodeAktif, metrikUtama } from '../metrics.js?v=5';
import { esc, fmtNum, fmtPct, fmtRp, fmtTgl, fmtTglPendek, lineChart, barList, diffDays, today, HARI_PENDEK, weekdayIdx } from '../util.js?v=5';
import { TAKTIK } from './strategi.js?v=5';

let pilih = null;

export function fmtKpi(kpi, v) {
  if (v == null) return '–';
  if (['klikPerProfil', 'beliPerKunjungan', 'bab12'].includes(kpi)) return fmtPct(v);
  return fmtNum(v, 1);
}

export function render(el, ctx) {
  const s = getState();
  const { list, cur } = periodeAktif();
  const p = list.find(x => x.no === pilih) || cur;
  const idx = list.indexOf(p);
  let k = kpiPeriode(p);
  const prev = idx > 0 ? kpiPeriode(list[idx - 1]) : null;
  const base = baselineIG();
  const adaData = !!(k.ig || k.lynk || k.kk || k.komentarRata != null);
  // tanpa data periode ini: tampilkan garis awal agar rapor tidak kosong
  let pakaiGarisAwal = false;
  if (!k.ig && base) {
    pakaiGarisAwal = true;
    k = { ...k, ig: base, jangkauanHari: base.jangkauan / base.periode, akunHari: base.akunBerinteraksi / base.periode, klikPerProfil: base.kunjunganProfil ? base.klikTautan / base.kunjunganProfil : null };
  }
  const { terlemah, skor } = tahapTerlemah(k);

  el.innerHTML = `
  <div class="sec-head"><div><h1>Rapor</h1><div class="muted">${esc(p.label)} · ${fmtTgl(p.mulai)} – ${fmtTgl(p.akhir)}${p.no === 0 ? ' · data akun Insights ikut mencakup hari sebelum periode' : ''}</div></div>
    <div class="row"><select id="per">${list.filter(x => diffDays(x.mulai, today()) >= 0).map(x => `<option value="${x.no}" ${x === p ? 'selected' : ''}>${esc(x.label)} (${fmtTglPendek(x.mulai)}–${fmtTglPendek(x.akhir)})</option>`).join('')}</select>
    <button class="btn primary" id="go-data">📥 Masukkan data</button></div></div>
  ${pakaiGarisAwal ? `<div class="note info">Data akun untuk periode ini belum masuk. Angka akun di bawah memakai <b>garis awal</b> (${esc(fmtTgl(base.tanggalData))}, ${base.periode} hari). Ambil data Minggu malam lewat <b>Data Masuk</b>.</div>` : ''}
  <div class="kpis" id="kpis" style="margin-top:12px"></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card" id="weak"></div>
    <div class="card"><h3>Catatan otomatis</h3><div class="notes" id="notes"></div></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Penjualan per lini</h3><div id="lini"></div></div>
    <div class="card" id="novel"></div>
  </div>
  <div class="card" style="margin-top:14px"><div class="row between"><h3>Agenda periode ini</h3><button class="btn small" id="go-cal">Buka kalender →</button></div><div id="agenda"></div></div>
  <div class="card" style="margin-top:14px"><h3>Ringkasan per peran (dari LAPOR)</h3><div id="peran"></div></div>
  `;
  el.querySelector('#per').onchange = e => { pilih = Number(e.target.value); ctx.rerender(); };
  el.querySelector('#go-data').onclick = () => ctx.go('data');
  el.querySelector('#go-cal').onclick = () => ctx.go('kalender');

  // KPI
  const kp = el.querySelector('#kpis');
  for (const t of TAHAP) {
    const v = k[t.kpi], tg = targetOf(t.kpi), pv = prev ? prev[t.kpi] : null;
    const capai = v != null && tg ? Math.min(1, v / tg) : 0;
    let delta = '';
    if (v != null && pv != null && pv !== 0 && !pakaiGarisAwal) {
      const d = (v - pv) / pv;
      delta = `<span class="delta ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(d) * 100, 0)}%</span> vs periode lalu`;
    }
    const weak = terlemah && terlemah.key === t.key;
    kp.insertAdjacentHTML('beforeend', `<div class="kpi ${weak ? 'weak' : ''}"><div class="lbl">${esc(t.nama)}</div><div class="val">${fmtKpi(t.kpi, v)}</div>
      <div class="sub">${esc(t.satuan)} · target ${fmtKpi(t.kpi, tg)}</div><div class="sub">${delta || (v == null ? 'belum ada data' : '&nbsp;')}</div>
      <div class="progress"><span style="width:${Math.round(capai * 100)}%"></span></div></div>`);
  }
  const extra = `<div class="kpi"><div class="lbl">Penjualan</div><div class="val">${k.penjualan != null ? fmtRp(k.penjualan) : '–'}</div><div class="sub">${k.pembeli != null ? `${fmtNum(k.pembeli)} transaksi lynk` : 'tanpa target · dari data lynk/KaryaKarsa'}</div></div>`;
  kp.insertAdjacentHTML('beforeend', extra);

  // tahap terlemah + taktik
  const w = el.querySelector('#weak');
  if (terlemah) {
    const tk = TAKTIK[terlemah.key];
    w.innerHTML = `<h3>Tahap terlemah: ${esc(terlemah.nama)}</h3>
      <div class="muted small">Baru ${fmtNum(terlemah.capai * 100, 0)}% dari target. Eksperimen minggu ini diarahkan ke sini.</div>
      <ul class="taktik">${(tk?.taktik || []).slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="row"><button class="btn small" id="go-str">Lihat semua taktik →</button><button class="btn small primary" id="go-eks">Catat eksperimen</button></div>`;
    w.querySelector('#go-str').onclick = () => ctx.go('strategi', { tahap: terlemah.key });
    w.querySelector('#go-eks').onclick = () => ctx.go('analisis', { tab: 'eksperimen', tahap: terlemah.key });
  } else w.innerHTML = `<h3>Tahap terlemah</h3><div class="empty">Belum ada data yang cukup.</div>`;

  // catatan
  el.querySelector('#notes').innerHTML = catatanOtomatis().map(n => `<div class="note ${n.lvl}">${esc(n.teks)}</div>`).join('');

  // lini
  const li = el.querySelector('#lini');
  if (k.penjualan == null) li.innerHTML = `<div class="empty">Belum ada data penjualan periode ini. Masukkan DATA-LYNK dari dasbor lynk.</div>`;
  else {
    li.innerHTML = barList(s.config.lini.map(l => ({ label: l, value: k.lini[l] || 0 })), { fmt: fmtRp })
      + (k.kodePromo?.length ? `<h3 style="margin-top:12px">Kode promo</h3><table class="t"><tr><th>Kode</th><th class="num">Dipakai</th><th class="num">Nominal</th></tr>${k.kodePromo.map(x => `<tr><td>${esc(x.kode)}</td><td class="num">${fmtNum(x.dipakai)}</td><td class="num">${fmtRp(x.nominal)}</td></tr>`).join('')}</table>` : '');
  }

  // novel
  const nv = el.querySelector('#novel');
  const perNovel = {};
  for (const d of s.data.kk) if (!perNovel[d.novelId] || perNovel[d.novelId].tanggalData < d.tanggalData) perNovel[d.novelId] = d;
  const novels = Object.values(perNovel);
  if (!novels.length) nv.innerHTML = `<h3>Kurva pembaca novel</h3><div class="empty">Belum ada data KaryaKarsa.</div>`;
  else {
    const maxBab = Math.max(...novels.map(n => n.bab.length));
    const labels = Array.from({ length: Math.min(maxBab, 25) }, (_, i) => String(i + 1));
    const series = novels.map(n => {
      const b1 = n.bab.find(b => b.no === 1)?.dilihat || null;
      return { name: n.novelId, values: labels.map((_, i) => { const b = n.bab.find(x => x.no === i + 1); return b && b1 ? b.dilihat / b1 * 100 : null; }), dashed: n.novelId !== s.config.novelAktif };
    });
    const aktif = perNovel[s.config.novelAktif];
    nv.innerHTML = lineChart(series, labels, { title: 'Pembaca per bab (% dari bab 1)', yFmt: v => `${fmtNum(v)}%` })
      + (aktif ? `<div class="small muted">Novel aktif ${esc(aktif.novelId)} · data ${fmtTgl(aktif.tanggalData)} · bab 1: ${fmtNum(aktif.bab.find(b => b.no === 1)?.dilihat)} pembaca</div>` : '');
  }

  // agenda
  const ag = el.querySelector('#agenda');
  const items = semuaItem().filter(it => diffDays(p.mulai, it.tanggal) >= 0 && diffDays(it.tanggal, p.akhir) >= 0).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || laneOf(a).localeCompare(laneOf(b)));
  if (!items.length) ag.innerHTML = `<div class="empty">Belum ada episode terjadwal di periode ini.</div>`;
  else ag.innerHTML = `<div class="tbl-wrap"><table class="t"><tr><th>Tanggal</th><th>ID</th><th>Peran</th><th>Format</th><th>Isi</th><th>Status</th><th></th></tr>${items.map((it, i) => `
    <tr><td>${HARI_PENDEK[weekdayIdx(it.tanggal)]}, ${fmtTglPendek(it.tanggal)}</td><td><b>${esc(it.brief.id)}</b></td><td><span class="chip ${esc(it.brief.peran)}">${esc(it.brief.peran)}</span></td>
    <td>${esc(it.format || '-')}</td><td>${esc(it.ep.hook && it.ep.hook !== '-' ? it.ep.hook : it.ep.isi)}</td><td><span class="chip ${esc(it.ep.status || 'rencana')}">${esc(it.ep.status || 'rencana')}</span></td>
    <td>${(it.ep.status || 'rencana') === 'rencana' || it.ep.status === 'diproduksi' ? `<button class="btn small" data-terbit="${i}">✓ terbit</button>` : ''}</td></tr>`).join('')}</table></div>`;
  ag.querySelectorAll('[data-terbit]').forEach(b => b.onclick = () => { const it = items[Number(b.dataset.terbit)]; update(() => { it.ep.status = 'terbit'; }); ctx.rerender(); });

  // per peran
  const st = statPosting();
  const pr = el.querySelector('#peran');
  if (!st.rows.length) pr.innerHTML = `<div class="empty">Belum ada LAPOR. Tempel blok LAPOR-INTEL dari studio di <b>Data Masuk</b>.</div>`;
  else pr.innerHTML = `<table class="t"><tr><th>Peran</th><th class="num">Posting</th><th class="num">Tayangan</th><th class="num">Jangkauan</th><th class="num">Bagikan</th><th class="num">Simpan</th><th class="num">Komentar kata kunci</th><th class="num">Klik</th><th>Ukuran utama</th></tr>
    ${st.peran.map(g => `<tr><td><span class="chip ${esc(g.k)}">${esc(g.k)}</span></td><td class="num">${g.n}</td>${['TAYANGAN', 'JANGKAUAN', 'BAGIKAN', 'SIMPAN', 'KOMENTAR_KATA_KUNCI', 'KLIK_TAUTAN'].map(m => `<td class="num">${fmtNum(g.avg[m], 1)}</td>`).join('')}<td class="small">${esc(metrikUtama(g.k).toLowerCase().replace(/_/g, ' '))}</td></tr>`).join('')}</table><div class="small muted">Rata-rata per posting.</div>`;
}
