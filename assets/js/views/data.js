import { getState, update } from '../store.js?v=2';
import { readMhtmlFile } from '../mhtml.js?v=2';
import { dataToText, laporTemplate } from '../blocks.js?v=2';
import { previewBlocks, simpanBlocks } from '../importer.js?v=2';
import { liniProduk } from '../metrics.js?v=2';
import { esc, copyText, today, toast, fmtTgl, fmtNum, fmtRp } from '../util.js?v=2';
import { modal, confirmBox, subTabs } from '../ui.js?v=2';

let sub = 'mhtml';

export function render(el, ctx) {
  if (ctx.params.sub) sub = ctx.params.sub;
  el.innerHTML = `<div class="sec-head"><div><h1>Data Masuk</h1><div class="muted">Empat jalur: MHTML (otomatis) · tangkapan layar lewat Gemini · tempel blok · isi manual. Angka selalu diperiksa sebelum disimpan.</div></div></div>`;
  subTabs(el, [['mhtml', '📄 File MHTML'], ['ss', '🖼️ Tangkapan layar → Gemini'], ['blok', '📋 Tempel blok'], ['manual', '✍️ Isi manual'], ['riwayat', '🗂️ Riwayat data']], sub, k => { sub = k; ctx.rerender(); });
  const box = document.createElement('div'); el.appendChild(box);
  ({ mhtml, ss, blok, manual, riwayat })[sub](box, ctx);
}

// ---------- formulir periksa ----------
const IG_FIELDS = [['tanggalData', 'Tanggal data', 'date'], ['periode', 'Periode (hari)'], ['pengikut', 'Pengikut'], ['tayangan', 'Tayangan'], ['nonPengikutPersen', 'Tayangan bukan pengikut (%)'],
  ['jangkauan', 'Jangkauan (pemirsa)'], ['interaksi', 'Interaksi'], ['akunBerinteraksi', 'Akun berinteraksi'], ['kunjunganProfil', 'Kunjungan profil'], ['klikTautan', 'Klik tautan']];

export function reviewIG(d, ctx, sumber) {
  const body = document.createElement('div');
  body.innerHTML = `<p class="small muted">Periksa setiap angka dengan layar aslinya. Kosongkan bila tidak ada.</p><div class="form-grid">${IG_FIELDS.map(([k, l, t]) => `<label class="f">${l}<input name="${k}" type="${t || 'text'}" value="${esc(d[k] ?? '')}"></label>`).join('')}
    <label class="f full">Interaksi per format (story 59.8; posting 30.4; reels 9.8)<input name="fmt" value="${esc(Object.entries(d.interaksiFormat || {}).map(([k, v]) => `${k} ${v}`).join('; '))}"></label>
    <label class="f full">Konten populer (satu per baris: YYYY-MM-DD | tayangan)<textarea name="pop" class="mono" style="min-height:90px">${esc((d.populer || []).map(p => `${p.tanggal} | ${p.tayangan ?? '-'}`).join('\n'))}</textarea></label></div>`;
  modal('Periksa data Instagram', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const g = n => body.querySelector(`[name="${n}"]`).value.trim();
    const n = v => v === '' ? null : Number(String(v).replace(',', '.'));
    const obj = { jenis: 'ig', sumber, tanggalData: g('tanggalData') || today(), periode: n(g('periode')) || 7, interaksiFormat: {}, populer: [] };
    for (const [k] of IG_FIELDS.slice(2)) obj[k] = n(g(k));
    for (const part of g('fmt').split(';')) { const m = part.trim().match(/^([a-z]+)\s+([\d.,]+)/i); if (m) obj.interaksiFormat[m[1].toLowerCase()] = Number(m[2].replace(',', '.')); }
    for (const line of g('pop').split('\n')) { const [t, v] = line.split('|').map(x => x.trim()); if (t) obj.populer.push({ tanggal: t, tayangan: n(v) }); }
    simpanBlocks([{ type: 'DATA-IG', obj: { ...obj }, label: `Data IG ${obj.tanggalData}` }]);
    toast('Data Instagram disimpan'); ctx.rerender();
  } }]);
}

export function reviewKK(bab, ctx, sumber, tanggalData = today(), novelId = '') {
  const s = getState();
  const ids = [...new Set([s.config.novelAktif, ...s.data.kk.map(d => d.novelId), ...s.briefs.map(b => b.novelId).filter(Boolean)])].filter(Boolean);
  const body = document.createElement('div');
  body.innerHTML = `<div class="form-grid"><label class="f">NOVEL_ID<input name="novelId" list="dl-nid" value="${esc(novelId || s.config.novelAktif || '')}"><datalist id="dl-nid">${ids.map(i => `<option>${esc(i)}</option>`).join('')}</datalist></label>
    <label class="f">Tanggal data<input type="date" name="tgl" value="${esc(tanggalData)}"></label></div>
    <table class="t" style="margin-top:10px"><tr><th>Bab</th><th>Judul</th><th class="num">Dilihat</th><th class="num">Terjual</th></tr>${bab.map((b, i) => `<tr><td><input data-i="${i}" data-k="no" value="${esc(b.no ?? '')}" style="width:60px"></td><td><input data-i="${i}" data-k="judul" value="${esc(b.judul || '')}"></td>
    <td><input data-i="${i}" data-k="dilihat" value="${esc(b.dilihat ?? '')}" style="width:90px"></td><td><input data-i="${i}" data-k="terjual" value="${esc(b.terjual ?? '')}" style="width:90px"></td></tr>`).join('')}</table>
    <label class="f" style="margin-top:10px">Paket (satu per baris: nama | terjual | nominal)<textarea name="paket" class="mono" style="min-height:60px"></textarea></label>`;
  modal('Periksa data KaryaKarsa', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const nid = body.querySelector('[name="novelId"]').value.trim().toUpperCase().replace(/\s/g, '');
    if (!nid) { toast('NOVEL_ID wajib', 'err'); return false; }
    const rows = bab.map((b, i) => { const g = k => body.querySelector(`[data-i="${i}"][data-k="${k}"]`).value.trim(); const n = v => v === '' || v === '-' ? null : Number(v); return { no: n(g('no')), judul: g('judul'), dilihat: n(g('dilihat')), terjual: n(g('terjual')) }; }).filter(r => r.no != null);
    const paket = body.querySelector('[name="paket"]').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0]).map(p => ({ nama: p[0], terjual: p[1] && p[1] !== '-' ? Number(p[1]) : null, nominal: p[2] && p[2] !== '-' ? Number(p[2].replace(/\D/g, '')) : null }));
    simpanBlocks([{ type: 'DATA-KK', obj: { jenis: 'kk', sumber, tanggalData: body.querySelector('[name="tgl"]').value || today(), novelId: nid, bab: rows.sort((a, b) => a.no - b.no), paket }, label: `Data KaryaKarsa ${nid}` }]);
    toast('Data KaryaKarsa disimpan'); ctx.rerender();
  } }], { wide: true });
}

export function reviewLynk(d, ctx, sumber) {
  const s = getState();
  const produk = d.produk?.length ? d.produk : (s.katalogLynk || []).map(p => ({ nama: p.nama, dilihat: null, terjual: null, nominal: null }));
  const body = document.createElement('div');
  body.innerHTML = `<div class="form-grid"><label class="f">Tanggal data<input type="date" name="tgl" value="${esc(d.tanggalData || today())}"></label><label class="f">Periode (hari)<input name="periode" value="${esc(d.periode || 7)}"></label>
    <label class="f">Kunjungan halaman lynk<input name="kunj" value="${esc(d.kunjunganHalaman ?? '')}"></label><label class="f">Pembeli berulang (bila terlihat)<input name="ulang" value="${esc(d.pembeliUlang ?? '')}"></label></div>
    <table class="t" style="margin-top:10px"><tr><th>Produk</th><th>Lini</th><th class="num">Dilihat</th><th class="num">Terjual</th><th class="num">Nominal (Rp)</th></tr>${produk.map((p, i) => `<tr><td><input data-i="${i}" data-k="nama" value="${esc(p.nama)}"></td><td class="small">${esc(liniProduk(p.nama))}</td>
      <td><input data-i="${i}" data-k="dilihat" value="${esc(p.dilihat ?? '')}" style="width:80px"></td><td><input data-i="${i}" data-k="terjual" value="${esc(p.terjual ?? '')}" style="width:80px"></td><td><input data-i="${i}" data-k="nominal" value="${esc(p.nominal ?? '')}" style="width:110px"></td></tr>`).join('')}</table>
    <label class="f" style="margin-top:10px">Kode promo (satu per baris: KODE | dipakai | nominal)<textarea name="kode" class="mono" style="min-height:60px">${esc((d.kode || []).map(k => `${k.kode} | ${k.dipakai ?? '-'} | ${k.nominal ?? '-'}`).join('\n'))}</textarea></label>
    <p class="small muted">Produk tanpa penjualan boleh dikosongkan. Pengelompokan lini diatur di Pengaturan.</p>`;
  modal('Periksa data lynk', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const n = v => v === '' || v === '-' ? null : Number(String(v).replace(/[^\d.]/g, ''));
    const rows = produk.map((_, i) => { const g = k => body.querySelector(`[data-i="${i}"][data-k="${k}"]`).value.trim(); return { nama: g('nama'), dilihat: n(g('dilihat')), terjual: n(g('terjual')), nominal: n(g('nominal')) }; }).filter(r => r.nama && (r.dilihat != null || r.terjual != null || r.nominal != null));
    const kode = body.querySelector('[name="kode"]').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0]).map(p => ({ kode: p[0].toUpperCase(), dipakai: n(p[1] || ''), nominal: n(p[2] || '') }));
    const g = nm => body.querySelector(`[name="${nm}"]`).value.trim();
    simpanBlocks([{ type: 'DATA-LYNK', obj: { jenis: 'lynk', sumber, tanggalData: g('tgl') || today(), periode: n(g('periode')) || 7, kunjunganHalaman: n(g('kunj')), pembeliUlang: n(g('ulang')), produk: rows, kode }, label: 'Data lynk' }]);
    toast('Data lynk disimpan'); ctx.rerender();
  } }], { wide: true });
}

// ---------- MHTML ----------
function mhtml(box, ctx) {
  box.innerHTML = `<div class="card"><h3>Unggah file MHTML</h3>
    <p class="small muted">Di Chrome: buka halaman → <span class="kbd">Ctrl</span>+<span class="kbd">S</span> → simpan sebagai "Webpage, Single File (.mhtml)". Dikenali otomatis: Insight Instagram (pilih <b>7 hari terakhir</b>), profil Instagram, halaman lynk, daftar bab di dasbor KaryaKarsa.</p>
    <div class="row"><label class="f" style="max-width:220px">Tanggal data<input type="date" id="tgl" value="${today()}"></label></div>
    <div class="drop" id="drop" style="margin-top:10px">Seret file .mhtml ke sini, atau <label style="color:var(--teal);cursor:pointer;text-decoration:underline">pilih file<input type="file" id="file" accept=".mhtml,.mht" multiple hidden></label></div>
    <div id="out" style="margin-top:12px"></div></div>`;
  const drop = box.querySelector('#drop'), out = box.querySelector('#out');
  const handle = async files => {
    out.innerHTML = '';
    for (const f of files) {
      const card = document.createElement('div'); card.className = 'note'; card.style.marginBottom = '8px';
      card.innerHTML = `<b>${esc(f.name)}</b> · membaca…`; out.appendChild(card);
      try {
        const r = await readMhtmlFile(f, box.querySelector('#tgl').value || today());
        const parts = [];
        if (r.ig) parts.push(`<div class="row" style="margin-top:6px">✓ Insight Instagram (${r.ig.periode} hari): jangkauan ${fmtNum(r.ig.jangkauan)}, kunjungan profil ${fmtNum(r.ig.kunjunganProfil)}, klik ${fmtNum(r.ig.klikTautan)} <button class="btn small primary" data-a="ig">Periksa & simpan</button></div>`);
        if (r.profil && !r.ig) parts.push(`<div style="margin-top:6px">✓ Profil Instagram: ${fmtNum(r.profil.pengikut)} pengikut, ${fmtNum(r.profil.kiriman)} kiriman. <span class="small muted">Pengikut ikut disimpan bila Anda simpan data Insight tanggal yang sama.</span></div>`);
        if (r.lynk) parts.push(`<div class="row" style="margin-top:6px">✓ Halaman lynk publik: ${r.lynk.length} produk (tanpa angka penjualan). <button class="btn small" data-a="katalog">Simpan sebagai katalog produk</button></div>`);
        if (r.kk) parts.push(`<div class="row" style="margin-top:6px">✓ KaryaKarsa: ${r.kk.length} bab terbaca <button class="btn small primary" data-a="kk">Periksa & simpan</button></div>`);
        if (!parts.length) parts.push(`<div class="small" style="margin-top:6px">Isi halaman tidak dikenali (${r.lines} baris teks). Pakai jalur tangkapan layar → Gemini atau isi manual.</div>`);
        card.className = 'note ' + (parts.length && !/tidak dikenali/.test(parts[0]) ? 'ok' : 'warn');
        card.innerHTML = `<b>${esc(f.name)}</b>${parts.join('')}`;
        const tgl = box.querySelector('#tgl').value || today();
        card.querySelector('[data-a="ig"]')?.addEventListener('click', () => { if (r.profil && r.ig.pengikut == null) r.ig.pengikut = r.profil.pengikut; reviewIG(r.ig, ctx, `MHTML ${f.name}`); });
        card.querySelector('[data-a="kk"]')?.addEventListener('click', () => reviewKK(r.kk, ctx, `MHTML ${f.name}`, tgl));
        card.querySelector('[data-a="katalog"]')?.addEventListener('click', () => { update(st => { st.katalogLynk = r.lynk; }); toast(`${r.lynk.length} produk disimpan sebagai katalog (dipakai di formulir lynk)`); });
        if (r.profil && !r.ig) update(st => { st.profilTerakhir = { ...r.profil, tanggal: tgl }; });
      } catch (e) { card.className = 'note err'; card.innerHTML = `<b>${esc(f.name)}</b> — ${esc(e.message || e)}`; }
    }
  };
  box.querySelector('#file').onchange = e => handle([...e.target.files]);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); handle([...e.dataTransfer.files].filter(f => /\.mht(ml)?$/i.test(f.name))); };
}

// ---------- tangkapan layar → Gemini ----------
const ATURAN = `Aturan wajib:
1. Jangan menebak. Angka yang tidak terbaca atau tidak ada di gambar diisi "-".
2. Tulis angka polos tanpa titik ribuan (1614, bukan 1.614). Persen memakai titik desimal tanpa tanda % (58.3).
3. Tanggal dalam format YYYY-MM-DD.
4. Keluarkan HANYA blok di bawah ini di dalam satu blok kode, tanpa penjelasan apa pun.`;

export function promptGemini(jenis, opt = {}) {
  const tgl = opt.tanggal || today();
  if (jenis === 'ig') return `Baca tangkapan layar Insight Instagram terlampir.\n${ATURAN}\n\nPemetaan label: "Tayangan" → TAYANGAN; persen "Bukan Pengikut" di bagian Tayangan → TAYANGAN_NONPENGIKUT_PERSEN; "Pemirsa" atau "Akun yang dijangkau" → JANGKAUAN; "Interaksi" → INTERAKSI; "Akun yang berinteraksi" → AKUN_BERINTERAKSI; "Kunjungan profil" → KUNJUNGAN_PROFIL; "Ketukan tautan eksternal" → KLIK_TAUTAN; "Total pengikut" → PENGIKUT; persen Cerita/Postingan/Reel di "Berdasarkan interaksi konten" → INTERAKSI_FORMAT; "Konten populer berdasarkan tayangan" → satu baris POPULER per konten. PERIODE diisi 7 atau 30 sesuai teks "... hari terakhir".\n\n===DATA-IG v1===\nTANGGAL_DATA: ${tgl}\nPERIODE:\nPENGIKUT:\nTAYANGAN:\nTAYANGAN_NONPENGIKUT_PERSEN:\nJANGKAUAN:\nINTERAKSI:\nAKUN_BERINTERAKSI:\nKUNJUNGAN_PROFIL:\nKLIK_TAUTAN:\nINTERAKSI_FORMAT: story <persen>; posting <persen>; reels <persen>\nPOPULER: <YYYY-MM-DD> | <tayangan>\n===AKHIR-DATA===`;
  if (jenis === 'lynk') return `Baca tangkapan layar dasbor lynk.id terlampir (statistik kunjungan, penjualan, dan pemakaian kode promo).\n${ATURAN}\n\nPemetaan: total kunjungan/pengunjung halaman → KUNJUNGAN_HALAMAN; setiap produk satu baris PRODUK: nama | dilihat | terjual | pendapatan dalam rupiah; setiap kode promo satu baris KODE: kode | jumlah dipakai | nominal; pembeli yang membeli lebih dari sekali → PEMBELI_ULANG (isi "-" bila tidak terlihat). PERIODE = jumlah hari rentang data di layar.\n\n===DATA-LYNK v1.1===\nTANGGAL_DATA: ${tgl}\nPERIODE:\nKUNJUNGAN_HALAMAN:\nPEMBELI_ULANG:\nPRODUK: <nama> | <dilihat> | <terjual> | <nominal>\nKODE: <kode> | <dipakai> | <nominal>\n===AKHIR-DATA===`;
  if (jenis === 'kk') return `Baca tangkapan layar daftar karya di dasbor KaryaKarsa terlampir.\n${ATURAN}\n\nSetiap bab satu baris BAB: nomor | judul | angka di samping ikon mata (dilihat) | terjual (isi "-" bila tidak terlihat). "Epilog" diberi nomor setelah bab terakhir. Paket/bundel satu baris PAKET: nama | terjual | nominal.\n\n===DATA-KK v1===\nTANGGAL_DATA: ${tgl}\nNOVEL_ID: ${opt.novelId || '<KODE NOVEL>'}\nBAB: <no> | <judul> | <dilihat> | <terjual>\nPAKET: <nama> | <terjual> | <nominal>\n===AKHIR-DATA===`;
  if (jenis === 'lapor' && opt.brief) return `Baca tangkapan layar statistik posting Instagram terlampir (satu atau beberapa posting).\n${ATURAN}\n\nIsi kerangka di bawah. Setiap posting punya blok POSTING sendiri; cocokkan dengan tanggal dan format. "Tayangan" → TAYANGAN; "Akun yang dijangkau/Pemirsa" → JANGKAUAN; "Disimpan" → SIMPAN; "Dibagikan" → BAGIKAN; "Kunjungan profil" → KUNJUNGAN_PROFIL; "Ketukan tautan" → KLIK_TAUTAN; "Pengikut" (diperoleh) → PENGIKUT_BARU. KOMENTAR_KATA_KUNCI = jumlah komentar yang berisi kata "${opt.brief.kataKunci || '-'}" bila terlihat, selain itu "-".\n\n${laporTemplate(opt.brief).replace('TANGGAL_DATA: ', `TANGGAL_DATA: ${tgl}`)}`;
  return '';
}

function ss(box, ctx) {
  const s = getState();
  const aktif = s.briefs.filter(b => b.status !== 'batal').sort((a, b) => String(b.id).localeCompare(String(a.id)));
  box.innerHTML = `<div class="grid g2"><div class="card"><h3>1 · Tempel tangkapan layar (opsional, untuk pratinjau)</h3>
    <div class="drop" id="pz" tabindex="0">Klik di sini lalu tekan <span class="kbd">Ctrl</span>+<span class="kbd">V</span>, atau <label style="color:var(--teal);cursor:pointer;text-decoration:underline">pilih gambar<input type="file" id="img" accept="image/*" multiple hidden></label></div>
    <div id="imgs" class="row" style="margin-top:8px"></div><p class="small muted">Gambar tidak disimpan dan tidak dikirim ke mana pun oleh dashboard. Lampirkan gambar yang sama di Gemini.</p></div>
    <div class="card"><h3>2 · Buat prompt untuk Gemini</h3><div class="form-grid">
      <label class="f">Jenis layar<select id="jenis"><option value="ig">Insight akun Instagram</option><option value="lynk">Dasbor lynk (kunjungan & penjualan)</option><option value="kk">Dasbor KaryaKarsa (bab)</option><option value="lapor">Statistik posting → LAPOR</option></select></label>
      <label class="f">Tanggal data<input type="date" id="tgl" value="${today()}"></label>
      <label class="f" id="nid-w">NOVEL_ID<input id="nid" value="${esc(s.config.novelAktif || '')}"></label>
      <label class="f" id="br-w">Brief<select id="br">${aktif.map(b => `<option value="${esc(b.id)}">${esc(b.id)} · ${esc(b.kampanye)}</option>`).join('')}</select></label></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="cp">Salin prompt</button><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener">Buka Gemini ↗</a></div>
      <details class="box" style="margin-top:10px"><summary>Lihat prompt</summary><pre class="block" id="pv"></pre></details></div></div>
    <div class="card" style="margin-top:14px"><h3>3 · Tempel jawaban Gemini</h3><textarea id="ans" class="mono" placeholder="===DATA-IG v1===&#10;..."></textarea><div class="row" style="margin-top:8px"><button class="btn primary" id="go">Periksa jawaban</button></div></div>`;
  const pz = box.querySelector('#pz'), imgs = box.querySelector('#imgs');
  const addImg = file => { const u = URL.createObjectURL(file); imgs.insertAdjacentHTML('beforeend', `<img class="paste-img" src="${u}" alt="tangkapan layar">`); };
  pz.addEventListener('paste', e => { for (const it of e.clipboardData.items) if (it.type.startsWith('image/')) addImg(it.getAsFile()); });
  box.querySelector('#img').onchange = e => [...e.target.files].forEach(addImg);
  const upd = () => {
    const j = box.querySelector('#jenis').value;
    box.querySelector('#nid-w').style.display = j === 'kk' ? '' : 'none';
    box.querySelector('#br-w').style.display = j === 'lapor' ? '' : 'none';
    const brief = s.briefs.find(b => b.id === box.querySelector('#br').value);
    box.querySelector('#pv').textContent = promptGemini(j, { tanggal: box.querySelector('#tgl').value, novelId: box.querySelector('#nid').value.toUpperCase(), brief });
  };
  box.querySelectorAll('select,input').forEach(i => i.addEventListener('input', upd)); upd();
  box.querySelector('#cp').onclick = () => { upd(); copyText(box.querySelector('#pv').textContent); };
  box.querySelector('#go').onclick = () => periksaTempel(box.querySelector('#ans').value, ctx);
}

// tempel jawaban: data dibuka di formulir periksa; jenis lain langsung dipratinjau
function periksaTempel(text, ctx) {
  const items = previewBlocks(text);
  if (!items.length) { toast('Tidak ada blok yang dikenali', 'err'); return; }
  if (items.length === 1 && items[0].obj) {
    const r = items[0];
    if (r.type === 'DATA-IG') return reviewIG(r.obj, ctx, 'Gemini (tangkapan layar)');
    if (r.type === 'DATA-KK') return reviewKK(r.obj.bab, ctx, 'Gemini (tangkapan layar)', r.obj.tanggalData, r.obj.novelId);
    if (r.type === 'DATA-LYNK') return reviewLynk(r.obj, ctx, 'Gemini (tangkapan layar)');
  }
  konfirmasiBlok(items, ctx);
}

function konfirmasiBlok(items, ctx) {
  const html = `<div class="notes">${items.map(r => `<div class="note ${r.error || r.val?.err.length ? 'err' : r.val?.warn.length ? 'warn' : 'ok'}"><b>${esc(r.label || r.type)}</b>${r.error ? ` — ${esc(r.error)}` : ''}${r.val ? [...r.val.err, ...r.val.warn].map(m => `<div class="small">• ${esc(m)}</div>`).join('') : ''}
    ${r.obj && r.type === 'LAPOR-INTEL' ? `<div class="small">${r.obj.posting.map(p => `Posting ${esc(p.no)} ${esc(p.platform)}: tayangan ${fmtNum(p.m.TAYANGAN)}, jangkauan ${fmtNum(p.m.JANGKAUAN)}, kata kunci ${fmtNum(p.m.KOMENTAR_KATA_KUNCI)}`).join('<br>')}</div>` : ''}</div>`).join('')}</div>`;
  modal('Periksa blok', html, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const pesan = simpanBlocks(items);
    setTimeout(() => modal('Hasil', `<div class="notes">${pesan.map(p => `<div class="note ${p.startsWith('✗') ? 'err' : 'ok'}">${esc(p)}</div>`).join('')}</div>`), 30);
    ctx.rerender();
  } }]);
}

// ---------- tempel blok ----------
function blok(box, ctx) {
  box.innerHTML = `<div class="card"><h3>Tempel blok LAPOR / DATA / POLA / BRIEF / TREN</h3>
    <p class="small muted">Dari dashboard studio (kerangka LAPOR yang sudah diisi), dari Gemini, atau dari chat Ruang Analis. Satu blok data dibuka di formulir periksa; beberapa blok sekaligus dipratinjau dulu.</p>
    <textarea id="t" class="mono" style="min-height:240px"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" id="go">Periksa</button></div></div>`;
  box.querySelector('#go').onclick = () => periksaTempel(box.querySelector('#t').value, ctx);
}

// ---------- manual ----------
function manual(box, ctx) {
  box.innerHTML = `<div class="grid g3">
    <div class="card"><h3>Instagram</h3><p class="small muted">Angka akun dari Insight (7 hari).</p><button class="btn primary" id="ig">Isi data IG</button></div>
    <div class="card"><h3>lynk</h3><p class="small muted">Kunjungan, penjualan per produk, kode promo.</p><button class="btn primary" id="ly">Isi data lynk</button></div>
    <div class="card"><h3>KaryaKarsa</h3><p class="small muted">Pembaca per bab untuk satu novel.</p><button class="btn primary" id="kk">Isi data KaryaKarsa</button></div></div>`;
  box.querySelector('#ig').onclick = () => reviewIG({ tanggalData: today(), periode: 7 }, ctx, 'manual');
  box.querySelector('#ly').onclick = () => reviewLynk({ tanggalData: today(), periode: 7, produk: [], kode: [] }, ctx, 'manual');
  box.querySelector('#kk').onclick = () => {
    const s = getState();
    const last = [...s.data.kk].filter(d => d.novelId === s.config.novelAktif).sort((a, b) => b.tanggalData.localeCompare(a.tanggalData))[0];
    const bab = last ? last.bab.map(b => ({ ...b, dilihat: null, terjual: null })) : Array.from({ length: 10 }, (_, i) => ({ no: i + 1, judul: '', dilihat: null, terjual: null }));
    reviewKK(bab, ctx, 'manual');
  };
}

// ---------- riwayat ----------
function riwayat(box, ctx) {
  const s = getState();
  const sec = (judul, arr, key, cols) => `<div class="card" style="margin-bottom:14px"><h3>${judul}</h3>${!arr.length ? '<div class="empty">Belum ada.</div>' : `<div class="tbl-wrap"><table class="t"><tr><th>Tanggal</th>${cols.map(c => `<th class="num">${c[0]}</th>`).join('')}<th>Sumber</th><th></th></tr>
    ${arr.map((d, i) => ({ d, i })).sort((a, b) => b.d.tanggalData.localeCompare(a.d.tanggalData)).map(({ d, i }) => `<tr><td>${fmtTgl(d.tanggalData)}</td>${cols.map(c => `<td class="num">${c[1](d)}</td>`).join('')}<td class="small muted">${esc(d.sumber || '')}</td>
    <td><div class="row"><button class="btn small" data-cp="${key}:${i}">Salin blok</button><button class="btn small ghost" data-del="${key}:${i}">Hapus</button></div></td></tr>`).join('')}</table></div>`}</div>`;
  const lap = s.laporan;
  box.innerHTML = sec('Instagram', s.data.ig, 'ig', [['Hari', d => d.periode], ['Jangkauan', d => fmtNum(d.jangkauan)], ['Akun interaksi', d => fmtNum(d.akunBerinteraksi)], ['Kunj. profil', d => fmtNum(d.kunjunganProfil)], ['Klik', d => fmtNum(d.klikTautan)], ['Pengikut', d => fmtNum(d.pengikut)]])
    + sec('lynk', s.data.lynk, 'lynk', [['Kunjungan', d => fmtNum(d.kunjunganHalaman)], ['Terjual', d => fmtNum(d.produk.reduce((a, x) => a + (x.terjual || 0), 0))], ['Nominal', d => fmtRp(d.produk.reduce((a, x) => a + (x.nominal || 0), 0))]])
    + sec('KaryaKarsa', s.data.kk, 'kk', [['Novel', d => esc(d.novelId)], ['Bab', d => d.bab.length], ['Bab 1', d => fmtNum(d.bab.find(b => b.no === 1)?.dilihat)], ['Bab 2', d => fmtNum(d.bab.find(b => b.no === 2)?.dilihat)]])
    + `<div class="card"><h3>LAPOR</h3>${!lap.length ? '<div class="empty">Belum ada.</div>' : `<table class="t"><tr><th>ID</th><th>Tanggal data</th><th>Waktu ukur</th><th class="num">Posting</th><th></th></tr>${lap.map((l, i) => `<tr><td><b>${esc(l.id)}</b></td><td>${fmtTgl(l.tanggalData)}</td><td>${esc(l.waktuUkur)}</td><td class="num">${l.posting.length}</td><td><button class="btn small ghost" data-dl="${i}">Hapus</button></td></tr>`).join('')}</table>`}</div>`;
  box.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.cp.split(':'); copyText(dataToText(s.data[k][Number(i)])); });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Hapus data ini?', () => { const [k, i] = b.dataset.del.split(':'); update(st => st.data[k].splice(Number(i), 1)); ctx.rerender(); }, 'Hapus'));
  box.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => confirmBox('Hapus LAPOR ini?', () => { update(st => st.laporan.splice(Number(b.dataset.dl), 1)); ctx.rerender(); }, 'Hapus'));
}
