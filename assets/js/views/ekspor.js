import { getState, exportJson, importJson, periodeList, semuaItem } from '../store.js?v=7';
import { kpiPeriode, tahapTerlemah, TAHAP, targetOf, statPosting, saranPola, catatanOtomatis, periodeAktif } from '../metrics.js?v=7';
import { dataToText, polaKode } from '../blocks.js?v=7';
import { esc, copyText, download, today, diffDays, fmtTglPendek, addDays, toast } from '../util.js?v=7';
import { fmtKpi } from './rapor.js?v=7';
import { modal } from '../ui.js?v=7';
import { barisRingkasan } from './iklan.js?v=7';

let pilih = null;

export function ringkasan(p, { mentah = false } = {}) {
  const s = getState();
  const list = periodeList();
  const idx = list.findIndex(x => x.no === p.no);
  const k = kpiPeriode(p);
  const prev = idx > 0 ? kpiPeriode(list[idx - 1]) : null;
  const { terlemah } = tahapTerlemah(k);
  const L = ['===RINGKASAN-MINGGUAN v1===', `PERIODE: ${p.label} | ${p.mulai} s.d. ${p.akhir}`, `DIBUAT: ${today()}`];
  L.push(`DATA_AKUN: ${k.ig ? `IG ${k.ig.tanggalData} (${k.ig.periode} hari)` : 'belum ada'} · lynk: ${k.lynk ? k.lynk.tanggalData : 'belum ada'} · KaryaKarsa: ${k.kk ? `${k.kk.novelId} ${k.kk.tanggalData}` : 'belum ada'}`);
  for (const t of TAHAP) L.push(`KPI: ${t.nama} | ${fmtKpi(t.kpi, k[t.kpi])} | target ${fmtKpi(t.kpi, targetOf(t.kpi))} | periode lalu ${prev ? fmtKpi(t.kpi, prev[t.kpi]) : '–'}`);
  L.push(`TAHAP_TERLEMAH: ${terlemah ? `${terlemah.nama} (${Math.round(terlemah.capai * 100)}% target)` : '-'}`);
  L.push(`PENJUALAN: ${k.penjualan != null ? k.penjualan : '-'} | ${s.config.lini.map(l => `${l} ${k.lini[l] || 0}`).join('; ')}`);
  for (const kd of k.kodePromo || []) L.push(`KODE_PROMO: ${kd.kode} | dipakai ${kd.dipakai ?? '-'} | ${kd.nominal ?? '-'}`);
  if (k.kk) L.push(`NOVEL: ${k.kk.novelId} | ${k.kk.bab.map(b => `${b.no}:${b.dilihat ?? '-'}`).join(' ')}`);
  const rows = statPosting(r => r.tanggal && diffDays(p.mulai, r.tanggal) >= 0 && diffDays(r.tanggal, p.akhir) >= 0).rows;
  for (const r of rows) L.push(`POSTING: ${r.brief.id}#${r.no} | ${r.tanggal} | ${r.platform} | ${r.brief.peran} | ${polaKode(r.brief) || '-'} | tayang ${r.m.TAYANGAN ?? '-'} | jangkau ${r.m.JANGKAUAN ?? '-'} | simpan ${r.m.SIMPAN ?? '-'} | bagikan ${r.m.BAGIKAN ?? '-'} | kata kunci ${r.m.KOMENTAR_KATA_KUNCI ?? '-'} | profil ${r.m.KUNJUNGAN_PROFIL ?? '-'} | klik ${r.m.KLIK_TAUTAN ?? '-'} | ikut ${r.m.PENGIKUT_BARU ?? '-'}`);
  const items = semuaItem().filter(it => diffDays(p.mulai, it.tanggal) >= 0 && diffDays(it.tanggal, p.akhir) >= 0 && it.format && it.format !== '-');
  const cnt = st => items.filter(it => (it.ep.status || 'rencana') === st).length;
  L.push(`EPISODE: ${items.length} terjadwal | rencana ${cnt('rencana')} | diproduksi ${cnt('diproduksi')} | terbit ${cnt('terbit')} | dilapor ${cnt('dilapor')}`);
  for (const it of items.filter(it => (it.ep.status || 'rencana') === 'rencana' && diffDays(it.tanggal, today()) > 0)) L.push(`TERLEWAT: ${it.brief.id}#${it.ep.no} | ${it.tanggal} | ${it.format}`);
  for (const e of s.eksperimen.filter(x => x.periode === p.no)) L.push(`EKSPERIMEN: ${e.tahap} | ${e.hipotesis} | ${e.variabel}: ${e.dari} → ${e.ke} | brief ${e.brief || '-'} | hasil: ${e.hasil || '-'} | keputusan: ${e.keputusan || 'berjalan'}`);
  for (const sp of saranPola()) L.push(`POLA: ${sp.kode} | status ${s.pola.find(x => x.kode === sp.kode)?.status} | ${sp.n} posting | ${sp.saran}`);
  for (const n of catatanOtomatis()) L.push(`CATATAN: ${n.teks}`);
  const ideBaru = s.tren.filter(t => t.status === 'baru').length;
  if (ideBaru) L.push(`IDE_TREN_BARU: ${ideBaru}`);
  L.push(...barisRingkasan());
  L.push('PERTANYAAN: <tulis pertanyaan atau konteks tambahan untuk Ruang Analis>');
  L.push('===AKHIR-RINGKASAN===');
  let out = L.join('\n');
  if (mentah) {
    const dd = [k.ig, k.lynk, k.kk].filter(Boolean).map(dataToText);
    if (dd.length) out += '\n\n' + dd.join('\n\n');
  }
  return out;
}

export function render(el, ctx) {
  const { list, cur } = periodeAktif();
  const tersedia = list.filter(x => diffDays(x.mulai, today()) >= 0);
  const p = tersedia.find(x => x.no === pilih) || cur;
  el.innerHTML = `<div class="sec-head"><div><h1>Ekspor</h1><div class="muted">Ringkasan mingguan untuk ditempel di chat Ruang Analis setiap Minggu malam, dan cadangan data.</div></div></div>
  <div class="card"><div class="row between"><h3>Ringkasan mingguan</h3><div class="row"><select id="per">${tersedia.map(x => `<option value="${x.no}" ${x === p ? 'selected' : ''}>${esc(x.label)} (${fmtTglPendek(x.mulai)}–${fmtTglPendek(x.akhir)})</option>`).join('')}</select>
    <label class="small"><input type="checkbox" id="mentah" style="width:auto"> sertakan blok DATA</label><button class="btn primary" id="cp">Salin ringkasan</button></div></div>
    <pre class="block" id="pv" style="margin-top:10px"></pre></div>
  <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Cadangan JSON</h3><p class="small muted">Semua data hanya ada di browser ini. Unduh cadangan setiap selesai sesi mingguan; simpan di Drive.</p>
    <div class="row"><button class="btn primary" id="dl">💾 Unduh cadangan</button><label class="btn">⤒ Pulihkan dari file<input type="file" id="up" accept=".json" hidden></label></div></div>
    <div class="card"><h3>Pindah perangkat</h3><p class="small muted">Unduh cadangan di perangkat lama, buka dashboard di perangkat baru, buat kata sandi, lalu pulihkan dari file. Kata sandi tidak ikut tersimpan di cadangan.</p></div></div>`;
  const upd = () => { el.querySelector('#pv').textContent = ringkasan(p, { mentah: el.querySelector('#mentah').checked }); };
  el.querySelector('#per').onchange = e => { pilih = Number(e.target.value); ctx.rerender(); };
  el.querySelector('#mentah').onchange = upd; upd();
  el.querySelector('#cp').onclick = () => copyText(el.querySelector('#pv').textContent);
  el.querySelector('#dl').onclick = () => download(`studio-analis-cadangan-${today()}.json`, exportJson());
  el.querySelector('#up').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const text = await f.text();
    modal('Pulihkan cadangan', '<p>Semua data di browser ini akan diganti isi file cadangan. Lanjutkan?</p>', [{ label: 'Batal' }, { label: 'Pulihkan', cls: 'primary', onClick: () => { try { importJson(text); toast('Cadangan dipulihkan'); ctx.rerender(); } catch (err) { toast(err.message, 'err'); } } }]);
  };
}
