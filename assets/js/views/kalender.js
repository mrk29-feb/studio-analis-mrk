import { getState, update, semuaItem, laneOf, idBase, idRev, idNum } from '../store.js?v=4';
import { briefToText, validateBrief, laporTemplate, polaKode } from '../blocks.js?v=4';
import { simpanBrief, previewBlocks, simpanBlocks } from '../importer.js?v=4';
import { esc, copyText, today, addDays, mondayOf, diffDays, fmtTgl, fmtTglPendek, HARI, HARI_PENDEK, weekdayIdx, toast, uid } from '../util.js?v=4';
import { modal, confirmBox, subTabs } from '../ui.js?v=4';

let sub = 'minggu';
let mingguMulai = null;
const LANES = [['A', '15.00–18.00', 'sisi Pipit'], ['B', '19.00–21.00', 'sisi kos & novel'], ['C', 'Story & Threads', 'harian'], ['T', 'Tugas', 'non-posting']];
const UKUR_BAWAAN = { hiburan: 'bagikan; simpan; pengikut_baru; jangkauan', jembatan: 'tayangan; komentar_kata_kunci; klik_tautan; penjualan', jualan: 'klik_tautan; penjualan' };
const JAM_LANE = { A: '15.00–18.00', B: '19.00–21.00', C: '19.00–21.00' };

export function render(el, ctx) {
  if (ctx.params.baru) { openBriefEditor(ctx.params.baru, ctx); }
  if (ctx.params.sub) sub = ctx.params.sub;
  el.innerHTML = `<div class="sec-head"><div><h1>Kalender & Brief</h1><div class="muted">Dashboard ini pencatat ID resmi. Brief dari chat Ruang Analis memakai <code>ID: BARU</code>.</div></div>
    <div class="row"><button class="btn" id="lepas">+ Konten lepas</button><button class="btn primary" id="baru">+ Brief baru</button></div></div>`;
  el.querySelector('#baru').onclick = () => openBriefEditor({}, ctx);
  el.querySelector('#lepas').onclick = () => formLepas(ctx);
  subTabs(el, [['minggu', 'Minggu'], ['daftar', 'Daftar brief'], ['impor', 'Tempel brief']], sub, k => { sub = k; ctx.rerender(); });
  const box = document.createElement('div'); el.appendChild(box);
  ({ minggu, daftar, impor })[sub](box, ctx);
}

// ---------- tampilan minggu ----------
function minggu(box, ctx) {
  const s = getState();
  mingguMulai = mingguMulai || mondayOf(today());
  const days = Array.from({ length: 7 }, (_, i) => addDays(mingguMulai, i));
  const items = semuaItem().filter(it => diffDays(days[0], it.tanggal) >= 0 && diffDays(it.tanggal, days[6]) >= 0);
  const mode = s.config.ritmeMode || 'penuh';
  const slots = s.config.ritme.filter(r => mode === 'penuh' || r.minimum);
  box.innerHTML = `<div class="row between" style="margin-bottom:10px"><div class="row"><button class="btn small" id="prev">← Minggu lalu</button><button class="btn small" id="now">Minggu ini</button><button class="btn small" id="next">Minggu depan →</button>
    <b>${fmtTgl(days[0])} – ${fmtTgl(days[6])}</b></div><div class="small muted">Ritme: ${mode === 'penuh' ? 'penuh (Reels setiap hari)' : 'minimum'} · garis putus = slot kosong, klik untuk membuat brief</div></div>
    <div class="tbl-wrap"><div class="cal" id="cal"></div></div>
    <div class="row small muted" style="margin-top:8px"><span class="chip hiburan">hiburan</span><span class="chip jembatan">jembatan</span><span class="chip jualan">jualan</span><span>Bingkai merah = dua posting grid di jalur yang sama.</span></div>`;
  box.querySelector('#prev').onclick = () => { mingguMulai = addDays(mingguMulai, -7); ctx.rerender(); };
  box.querySelector('#next').onclick = () => { mingguMulai = addDays(mingguMulai, 7); ctx.rerender(); };
  box.querySelector('#now').onclick = () => { mingguMulai = mondayOf(today()); ctx.rerender(); };
  const cal = box.querySelector('#cal');
  let html = `<div class="hd"></div>`;
  for (const d of days) {
    const mo = s.momen.filter(m => m.tanggal === d);
    html += `<div class="hd ${d === today() ? 'today' : ''}">${HARI_PENDEK[weekdayIdx(d)]} ${fmtTglPendek(d)}${mo.map(m => `<span class="momen" title="${esc(m.ide || '')}">★ ${esc(m.nama)}${m.perkiraan ? ' (perk.)' : ''}</span>`).join('')}</div>`;
  }
  const refs = [];
  for (const [lane, jam, ket] of LANES) {
    html += `<div class="lane">${esc(jam)}<br><span class="tiny">${esc(ket)}</span></div>`;
    days.forEach((d, di) => {
      const cell = items.filter(it => it.tanggal === d && laneOf(it) === lane);
      const grid = cell.filter(it => /carousel|reels|video/.test(it.format));
      const bentrok = lane !== 'C' && lane !== 'T' && grid.length > 1;
      let c = '';
      for (const it of cell) {
        refs.push(it);
        const st = it.ep.status || 'rencana';
        c += `<span class="item ${lane === 'T' ? 'tugas' : esc(it.brief.peran)} ${st} ${bentrok && grid.includes(it) ? 'bentrok' : ''}" data-it="${refs.length - 1}"><span class="id">${esc(it.brief.id)}</span> <span class="st">${st === 'terbit' ? '✓' : st === 'dilapor' ? '✓✓' : st === 'diproduksi' ? '⚙' : ''}</span><br>${esc(it.format)} · ${esc((it.ep.hook && it.ep.hook !== '-' ? it.ep.hook : it.ep.isi).slice(0, 60))}</span>`;
      }
      const slotHere = diffDays(today(), d) >= 0 ? slots.filter(r => r.hari === di && r.lane === lane) : [];
      const terisi = lane === 'C' ? (cell.length ? slotHere.length : 0) : grid.length;
      slotHere.slice(terisi).forEach(r => { c += `<span class="slot ${r.opsional ? 'opsional' : ''}" data-slot="${di}|${lane}|${esc(r.peran)}|${esc(r.format)}|${esc(r.label)}" role="button">＋ ${esc(r.label)}${r.opsional ? ' (opsional)' : ''}</span>`; });
      html += `<div>${c}</div>`;
    });
  }
  cal.innerHTML = html;
  cal.querySelectorAll('[data-it]').forEach(x => x.onclick = () => detailItem(refs[Number(x.dataset.it)], ctx));
  cal.querySelectorAll('[data-slot]').forEach(x => x.onclick = () => {
    const [di, lane, peran, format, label] = x.dataset.slot.split('|');
    const sisi = lane === 'A' ? 'pipit' : 'kos';
    openBriefEditor({ peran, sisi, jam: JAM_LANE[lane], format, segmen: /novel/.test(label) && lane === 'C' ? 'novel' : 'komik', pola: /trailer/.test(label) ? 'P-02 Komik sebagai trailer' : /hiburan/.test(label) ? 'P-03 Tanggal tua relatable' : /Pipit/.test(label) ? 'P-01 Produk sebagai tantangan' : /Demo/.test(label) ? 'P-04 Demo gameplay' : '', episode: [{ no: '1', tanggal: days[Number(di)], hook: '', isi: label, format }] }, ctx);
  });
}

function detailItem(it, ctx) {
  const b = it.brief, e = it.ep;
  const body = document.createElement('div');
  body.innerHTML = `<div class="row"><span class="chip ${esc(b.peran)}">${esc(b.peran)}</span><span class="chip">${esc(b.segmen)}</span><span class="chip">sisi ${esc(b.sisi || '-')}</span>${b.pola ? `<span class="chip">${esc(polaKode(b))}</span>` : ''}<span class="muted small">${esc(b.kampanye)}</span></div>
    <h3 style="margin-top:10px">Episode ${esc(e.no)} · ${fmtTgl(e.tanggal, true)} · ${esc(it.format)}</h3>
    <div><b>Hook:</b> ${esc(e.hook || '-')}</div><div><b>Isi:</b> ${esc(e.isi || '-')}</div>
    <div class="small muted" style="margin-top:6px">CTA: ${esc(b.cta || '-')} · kata kunci ${esc(b.kataKunci || '-')} · kode promo ${esc(b.kodePromo || '-')} · jam ${esc(b.jam || '-')}</div>
    <div class="form-grid" style="margin-top:12px"><label class="f">Status<select id="st">${['rencana', 'diproduksi', 'terbit', 'dilapor'].map(v => `<option ${(e.status || 'rencana') === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="f">Tautan posting<input id="tt" value="${esc(e.tautan || '')}" placeholder="https://instagram.com/p/..."></label>
    <label class="f">Geser tanggal<input type="date" id="tg" value="${esc(e.tanggal)}"></label></div>`;
  modal(`Brief ${b.id}`, body, [
    { label: 'Salin brief', onClick: () => { copyText(briefToText(b)); return false; } },
    { label: 'Salin kerangka LAPOR', onClick: () => { copyText(laporTemplate(b)); return false; } },
    { label: 'Ubah brief', onClick: () => { openBriefEditor(b, ctx, true); } },
    { label: 'Simpan', cls: 'primary', onClick: () => { update(() => { e.status = body.querySelector('#st').value; e.tautan = body.querySelector('#tt').value.trim(); e.tanggal = body.querySelector('#tg').value || e.tanggal; }); ctx.rerender(); } },
  ]);
}

// ---------- daftar brief ----------
function daftar(box, ctx) {
  const s = getState();
  const list = [...s.briefs].sort((a, b) => idNum(b.id) - idNum(a.id) || String(b.id).localeCompare(String(a.id)));
  const rentang = b => { const t = b.episode.map(e => e.tanggal).filter(Boolean).sort(); return t.length ? `${fmtTglPendek(t[0])}${t.length > 1 ? ' – ' + fmtTglPendek(t[t.length - 1]) : ''}` : '-'; };
  const prog = b => { const n = b.episode.length, done = b.episode.filter(e => ['terbit', 'dilapor'].includes(e.status)).length; return `${done}/${n}`; };
  box.innerHTML = `<div class="tbl-wrap"><table class="t"><tr><th>ID</th><th>Kampanye</th><th>Segmen</th><th>Peran</th><th>Pola</th><th>Jadwal</th><th class="num">Terbit</th><th>Status</th><th></th></tr>
  ${list.map(b => `<tr><td><b>${esc(b.id)}</b>${b.sumber === 'lepas' ? '<div class="tiny muted">lepas</div>' : ''}</td><td>${esc(b.kampanye)}<div class="tiny muted">${esc(b.tujuan)}</div></td><td>${esc(b.segmen)}</td><td><span class="chip ${esc(b.peran)}">${esc(b.peran)}</span></td>
    <td>${esc(polaKode(b) || '-')}</td><td class="small">${rentang(b)}</td><td class="num">${prog(b)}</td><td><span class="chip ${esc(b.status)}">${esc(b.status)}</span></td>
    <td><div class="row"><button class="btn small" data-cp="${esc(b.id)}">Salin</button><button class="btn small" data-lp="${esc(b.id)}">LAPOR</button><button class="btn small ghost" data-ed="${esc(b.id)}">Ubah</button>
    <button class="btn small ghost" data-tg="${esc(b.id)}">${b.status === 'batal' ? 'Aktifkan' : 'Batalkan'}</button><button class="btn small ghost" data-del="${esc(b.id)}">Hapus</button></div></td></tr>`).join('')}</table></div>`;
  const f = id => s.briefs.find(b => b.id === id);
  box.querySelectorAll('[data-cp]').forEach(x => x.onclick = () => copyText(briefToText(f(x.dataset.cp))));
  box.querySelectorAll('[data-lp]').forEach(x => x.onclick = () => copyText(laporTemplate(f(x.dataset.lp))));
  box.querySelectorAll('[data-ed]').forEach(x => x.onclick = () => openBriefEditor(f(x.dataset.ed), ctx, true));
  box.querySelectorAll('[data-tg]').forEach(x => x.onclick = () => { update(() => { const b = f(x.dataset.tg); b.status = b.status === 'batal' ? 'aktif' : 'batal'; }); ctx.rerender(); });
  box.querySelectorAll('[data-del]').forEach(x => x.onclick = () => confirmBox(`Hapus brief ${x.dataset.del}? Nomornya tidak dipakai ulang.`, () => { update(st => { st.briefs = st.briefs.filter(b => b.id !== x.dataset.del); }); ctx.rerender(); }, 'Hapus'));
}

// ---------- tempel brief ----------
function impor(box, ctx) {
  box.innerHTML = `<div class="card"><h3>Tempel blok dari chat Ruang Analis atau studio</h3>
    <p class="small muted">Bisa beberapa blok sekaligus: BRIEF-INTEL, POLA-INTEL, LAPOR-INTEL, DATA-*, TREN. Brief dengan <code>ID: BARU</code> diberi nomor berikutnya. Revisi (<code>-r2</code>) menggantikan versi lama, status episode dipertahankan.</p>
    <textarea id="txt" class="mono" style="min-height:220px" placeholder="===BRIEF-INTEL v1.4===&#10;ID: BARU&#10;..."></textarea>
    <div class="row" style="margin-top:8px"><button class="btn" id="cek">Periksa</button><button class="btn primary" id="simpan" disabled>Simpan semua</button></div><div id="hasil" style="margin-top:10px"></div></div>`;
  let items = [];
  const cek = () => {
    items = previewBlocks(box.querySelector('#txt').value);
    const h = box.querySelector('#hasil');
    if (!items.length) { h.innerHTML = `<div class="note warn">Tidak ada blok yang dikenali. Pastikan penanda ===...=== ikut tersalin.</div>`; box.querySelector('#simpan').disabled = true; return; }
    h.innerHTML = `<div class="notes">${items.map(r => `<div class="note ${r.error || r.val?.err.length ? 'err' : r.val?.warn.length ? 'warn' : 'ok'}"><b>${esc(r.label || r.type)}</b>${r.error ? ` — ${esc(r.error)}` : ''}${r.val ? [...r.val.err, ...r.val.warn].map(m => `<div class="small">• ${esc(m)}</div>`).join('') : ''}</div>`).join('')}</div>`;
    box.querySelector('#simpan').disabled = false;
  };
  box.querySelector('#cek').onclick = cek;
  box.querySelector('#simpan').onclick = () => {
    if (!items.length) cek();
    const pesan = simpanBlocks(items);
    modal('Hasil penyimpanan', `<div class="notes">${pesan.map(p => `<div class="note ${p.startsWith('✗') ? 'err' : 'ok'}">${esc(p)}</div>`).join('')}</div>`);
    box.querySelector('#txt').value = ''; items = []; box.querySelector('#hasil').innerHTML = '';
  };
}

// ---------- editor brief ----------
export function openBriefEditor(prefill, ctx, editing = false) {
  const s = getState();
  const b = JSON.parse(JSON.stringify({
    id: 'BARU', tanggal: today(), segmen: 'komik', peran: 'jembatan', sisi: '', kampanye: '', tujuan: '', produk: null, tampilkan: '', novel: null, novelId: '', statusNovel: '', babSumber: '', batasBab: '',
    pola: '', format: '', episode: [], cta: '', kataKunci: '', kodePromo: '', caraAjakan: '', jam: '', ukur: '', hindari: '', sumberTrailer: '', ...prefill,
  }));
  if (!editing) b.id = 'BARU';
  if (!b.episode.length) b.episode.push({ no: '1', tanggal: today(), hook: '', isi: '', format: '' });
  if (!b.ukur) b.ukur = UKUR_BAWAAN[b.peran] || '';
  const body = document.createElement('div');
  const opt = (arr, v) => arr.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
  const polaOpts = ['', ...s.pola.filter(p => p.status !== 'pensiun').map(p => `${p.kode} ${p.nama}`)];
  const FORMATS = ['carousel', 'reels', 'reels-sudut', 'story', 'threads', 'video'];
  body.innerHTML = `
  <div class="form-grid">
    <label class="f">ID<input value="${esc(b.id)}" readonly></label>
    <label class="f">${editing ? `<span><input type="checkbox" id="rev" style="width:auto"> Simpan sebagai revisi (-r${idRev(b.id) + 1})</span>` : 'Tanggal brief'}${editing ? '' : `<input type="date" name="tanggal" value="${esc(b.tanggal)}">`}</label>
    <label class="f">Segmen<select name="segmen">${opt(['komik', 'lembar', 'main', 'novel'], b.segmen)}</select></label>
    <label class="f">Peran<select name="peran">${opt(['hiburan', 'jembatan', 'jualan'], b.peran)}</select></label>
    <label class="f">Sisi<select name="sisi">${opt(['', 'pipit', 'kos'], b.sisi)}</select></label>
    <label class="f">Kampanye<input name="kampanye" list="dl-kamp" value="${esc(b.kampanye)}"><datalist id="dl-kamp">${s.kampanye.map(k => `<option>${esc(k.nama)}</option>`).join('')}</datalist></label>
    <label class="f full">Tujuan (satu kalimat)<input name="tujuan" value="${esc(b.tujuan)}"></label>
    <label class="f">Produk<input name="p_nama" value="${esc(b.produk?.nama || '')}"></label>
    <label class="f">Harga<input name="p_harga" value="${esc(b.produk?.harga || '')}"></label>
    <label class="f full">Tautan produk<input name="p_tautan" value="${esc(b.produk?.tautan || '')}"></label>
    <label class="f full">Tampilkan (halaman/permainan yang jadi tantangan)<input name="tampilkan" value="${esc(b.tampilkan)}"></label>
    <div class="full" id="novel-box">
      <div class="form-grid"><label class="f">Judul novel<input name="n_judul" value="${esc(b.novel?.judul || '')}"></label><label class="f">Platform<input name="n_platform" value="${esc(b.novel?.platform || '')}" placeholder="KaryaKarsa"></label>
      <label class="f full">Tautan novel<input name="n_tautan" value="${esc(b.novel?.tautan || '')}"></label>
      <label class="f">NOVEL_ID<input name="novelId" value="${esc(b.novelId)}" placeholder="KOTABARU"></label><label class="f">Status novel<select name="statusNovel">${opt(['', 'siap', 'tayang'], b.statusNovel)}</select></label>
      <label class="f">Bab sumber<input name="babSumber" value="${esc(b.babSumber)}" placeholder="1-3"></label><label class="f">Batas bab<input name="batasBab" value="${esc(b.batasBab)}" placeholder="3"></label></div></div>
    <label class="f">Pola<select name="pola">${polaOpts.map(x => `<option ${x === b.pola || (x && polaKode({ pola: x }) === polaKode(b)) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <div class="f"><span>Format</span><div class="row" id="fmt">${FORMATS.map(f => `<label class="small"><input type="checkbox" value="${f}" style="width:auto" ${b.format.split(';').map(x => x.trim()).includes(f) ? 'checked' : ''}> ${f}</label>`).join('')}</div></div>
  </div>
  <h3 style="margin-top:14px">Episode</h3><div id="eps"></div>
  <div class="row"><button class="btn small" id="add-ep">+ Episode</button><button class="btn small" id="h1">+ Reels H+1 untuk tiap carousel</button></div>
  <div class="form-grid" style="margin-top:12px">
    <label class="f full">CTA<input name="cta" list="dl-cta" value="${esc(b.cta)}"><datalist id="dl-cta">${s.cta.map(c => `<option>${esc(c.teks)}</option>`).join('')}</datalist></label>
    <label class="f">Kata kunci<input name="kataKunci" value="${esc(b.kataKunci)}"></label>
    <label class="f">Kode promo<input name="kodePromo" value="${esc(b.kodePromo)}"></label>
    <label class="f">Cara ajakan<select name="caraAjakan">${opt(['', 'dm', 'bio'], b.caraAjakan)}</select></label>
    <label class="f">Jam<input name="jam" list="dl-jam" value="${esc(b.jam)}"><datalist id="dl-jam"><option>15.00–18.00</option><option>19.00–21.00</option></datalist></label>
    <label class="f full">Ukur<input name="ukur" value="${esc(b.ukur)}"></label>
    <label class="f full">Hindari<input name="hindari" value="${esc(b.hindari)}"></label>
    <label class="f full" id="trailer-box">Sumber trailer (khusus 00xB: tempel blok TRAILER-NOVEL)<textarea name="sumberTrailer" class="mono" style="min-height:80px">${esc(b.sumberTrailer)}</textarea></label>
  </div>
  <div id="val" style="margin-top:10px"></div>
  <details class="box" style="margin-top:10px"><summary>Pratinjau blok</summary><pre class="block" id="prev"></pre></details>`;

  const rEps = () => {
    const eps = body.querySelector('#eps');
    eps.innerHTML = `<div class="tbl-wrap"><table class="t"><tr><th style="width:52px">No</th><th style="width:150px">Tanggal</th><th>Hook</th><th>Isi singkat</th><th style="width:130px">Format</th><th></th></tr>${b.episode.map((e, i) => `<tr>
      <td><input data-e="no" data-i="${i}" value="${esc(e.no)}"></td><td><input type="date" data-e="tanggal" data-i="${i}" value="${esc(e.tanggal)}"></td>
      <td><input data-e="hook" data-i="${i}" value="${esc(e.hook)}"></td><td><input data-e="isi" data-i="${i}" value="${esc(e.isi)}"></td>
      <td><input data-e="format" data-i="${i}" value="${esc(e.format)}" placeholder="carousel"></td><td><button class="btn small ghost" data-rm="${i}">✕</button></td></tr>`).join('')}</table></div>`;
    eps.querySelectorAll('[data-e]').forEach(inp => inp.oninput = () => { b.episode[Number(inp.dataset.i)][inp.dataset.e] = inp.value.replace(/\|/g, '/'); refresh(); });
    eps.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { b.episode.splice(Number(x.dataset.rm), 1); rEps(); refresh(); });
  };
  const read = () => {
    const g = n => body.querySelector(`[name="${n}"]`)?.value.trim().replace(/\|/g, '/') ?? '';
    if (!editing) b.tanggal = g('tanggal') || b.tanggal;
    for (const k of ['segmen', 'peran', 'sisi', 'kampanye', 'tujuan', 'tampilkan', 'novelId', 'statusNovel', 'babSumber', 'batasBab', 'pola', 'cta', 'caraAjakan', 'jam', 'ukur', 'hindari']) b[k] = g(k);
    b.kataKunci = g('kataKunci').toUpperCase().replace(/\s/g, ''); b.kodePromo = g('kodePromo').toUpperCase().replace(/\s/g, ''); b.novelId = b.novelId.toUpperCase().replace(/\s/g, '');
    b.sumberTrailer = body.querySelector('[name="sumberTrailer"]').value.trim();
    b.produk = g('p_nama') ? { nama: g('p_nama'), harga: g('p_harga'), tautan: g('p_tautan') } : null;
    b.novel = g('n_judul') ? { judul: g('n_judul'), platform: g('n_platform'), tautan: g('n_tautan') } : null;
    b.format = [...body.querySelectorAll('#fmt input:checked')].map(i => i.value).join('; ');
  };
  const refresh = () => {
    read();
    body.querySelector('#novel-box').style.display = (b.segmen === 'novel' || /P-02/.test(b.pola) || b.novel) ? '' : 'none';
    body.querySelector('#trailer-box').style.display = (/P-02/.test(b.pola) && b.segmen === 'komik') ? '' : 'none';
    const v = validateBrief({ ...b, id: b.id || 'BARU' });
    const kw = s.briefs.find(o => o.id !== b.id && o.status !== 'batal' && b.kataKunci && o.kataKunci === b.kataKunci && o.kampanye !== b.kampanye);
    if (kw) v.warn.push(`Kata kunci ${b.kataKunci} sudah dipakai kampanye "${kw.kampanye}" (brief ${kw.id}).`);
    if (/reels-sudut/.test(b.format) || b.episode.some(e => /reels-sudut/.test(e.format))) v.warn.push('reels-sudut: episode ini butuh gambar baru dari Gemini.');
    if (b.peran !== 'hiburan' && !b.kataKunci && b.segmen !== 'novel') v.warn.push('Jembatan/jualan sebaiknya punya kata kunci unik.');
    body.querySelector('#val').innerHTML = [...v.err.map(m => `<div class="note err">${esc(m)}</div>`), ...v.warn.map(m => `<div class="note warn">${esc(m)}</div>`)].join('') || '<div class="note ok">Format brief valid.</div>';
    body.querySelector('#prev').textContent = briefToText(b);
    return v;
  };
  body.querySelectorAll('[name]').forEach(i => i.addEventListener('input', refresh));
  body.querySelectorAll('#fmt input').forEach(i => i.addEventListener('change', refresh));
  body.querySelector('[name="peran"]').addEventListener('change', () => { const u = body.querySelector('[name="ukur"]'); u.value = UKUR_BAWAAN[body.querySelector('[name="peran"]').value]; refresh(); });
  body.querySelector('[name="kampanye"]').addEventListener('change', () => {
    const k = s.kampanye.find(x => x.nama === body.querySelector('[name="kampanye"]').value);
    if (!k) return;
    const set = (n, v) => { const i = body.querySelector(`[name="${n}"]`); if (i && !i.value && v) i.value = v; };
    set('p_nama', k.produk); set('p_harga', k.harga); set('p_tautan', k.tautan); set('kataKunci', k.kataKunci); set('kodePromo', k.kodePromo);
    if (k.sisi && k.sisi !== 'semua') body.querySelector('[name="sisi"]').value = k.sisi;
    refresh();
  });
  body.querySelector('#add-ep').onclick = () => { const last = b.episode[b.episode.length - 1]; b.episode.push({ no: String((Number(last?.no) || 0) + 1), tanggal: last ? addDays(last.tanggal || today(), 1) : today(), hook: '', isi: '', format: last?.format || '' }); rEps(); refresh(); };
  body.querySelector('#h1').onclick = () => {
    const tambah = [];
    for (const e of b.episode) if (/carousel/.test(e.format || b.format) && !b.episode.some(x => x.no === e.no && /reels/.test(x.format))) tambah.push({ no: e.no, tanggal: addDays(e.tanggal || today(), 1), hook: '', isi: `Cuplikan Ep${e.no}; hook, sampul, penutup beda dari carousel`, format: 'reels' });
    b.episode.push(...tambah); b.episode.sort((x, y) => (Number(x.no) - Number(y.no)) || String(x.tanggal).localeCompare(String(y.tanggal)));
    rEps(); refresh(); toast(`${tambah.length} episode Reels ditambahkan`);
  };
  rEps();
  modal(editing ? `Ubah brief ${b.id}` : 'Brief baru', body, [
    { label: 'Batal' },
    { label: 'Salin blok', onClick: () => { refresh(); copyText(briefToText(b)); return false; } },
    { label: 'Simpan', cls: 'primary', onClick: () => {
      const v = refresh();
      if (v.err.filter(m => !/^ID kosong/.test(m)).length) { toast('Perbaiki kesalahan format dulu', 'err'); return false; }
      if (editing && body.querySelector('#rev')?.checked) b.id = `${idBase(b.id)}-r${idRev(b.id) + 1}`;
      let res;
      update(st => { res = simpanBrief(b, st, { sumber: 'dashboard' }); });
      const saved = getState().briefs.find(x => x.id === res.id) || b;
      setTimeout(() => modal(`Brief ${res.id} tersimpan`, `<p class="small muted">${esc(res.msg)} Salin blok ini ke ruang produksi (${saved.segmen === 'novel' ? 'Novela Studio' : 'Kos Tanggal Tua Studio · 📥 Brief, lalu skill Gemini'}).</p><pre class="block">${esc(briefToText(saved))}</pre>`,
        [{ label: 'Salin kerangka LAPOR', onClick: () => { copyText(laporTemplate(saved)); return false; } }, { label: 'Salin brief', cls: 'primary', onClick: () => { copyText(briefToText(saved)); return false; } }, { label: 'Selesai' }], { wide: true }), 50);
      ctx.rerender();
    } },
  ], { wide: true });
  refresh();
}

// ---------- konten lepas ----------
function formLepas(ctx) {
  const s = getState();
  const body = document.createElement('div');
  body.innerHTML = `<p class="small muted">Untuk konten di luar rencana (mis. Reels demo game dengan video asli). Tetap mendapat ID agar ikut dilapor dan dianalisis.</p>
  <div class="form-grid">
    <label class="f">Tanggal terbit<input type="date" name="tanggal" value="${today()}"></label>
    <label class="f">Format<select name="format"><option>reels</option><option>carousel</option><option>story</option><option>threads</option><option>video</option></select></label>
    <label class="f">Segmen<select name="segmen"><option>main</option><option>lembar</option><option>komik</option><option>novel</option></select></label>
    <label class="f">Peran<select name="peran"><option>jembatan</option><option>hiburan</option><option>jualan</option></select></label>
    <label class="f">Sisi<select name="sisi"><option>pipit</option><option>kos</option><option></option></select></label>
    <label class="f">Kampanye<input name="kampanye" list="dl-k2"><datalist id="dl-k2">${s.kampanye.map(k => `<option>${esc(k.nama)}</option>`).join('')}</datalist></label>
    <label class="f full">Isi singkat<input name="isi" placeholder="Rekaman layar Taman Petualangan, tangan anak tanpa wajah"></label>
    <label class="f full">Hook (teks bingkai pertama)<input name="hook"></label>
    <label class="f">Produk<input name="produk"></label><label class="f">Tautan produk<input name="tautan"></label>
    <label class="f">Kata kunci<input name="kataKunci" placeholder="MAIN"></label><label class="f">Kode promo<input name="kodePromo"></label>
    <label class="f">Pola<select name="pola"><option value="">(tanpa pola)</option>${s.pola.map(p => `<option>${esc(p.kode + ' ' + p.nama)}</option>`).join('')}<option value="baru">Pola baru…</option></select></label>
    <label class="f">Nama pola baru<input name="polaBaru" placeholder="mis. Demo gameplay"></label>
    <label class="f">Status<select name="status"><option>terbit</option><option>rencana</option></select></label>
  </div>`;
  modal('Konten lepas', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const f = Object.fromEntries([...body.querySelectorAll('[name]')].map(i => [i.name, i.value.trim().replace(/\|/g, '/')]));
    let pola = f.pola;
    update(st => {
      if (pola === 'baru' && f.polaBaru) {
        const kode = 'P-' + String(Math.max(0, ...st.pola.map(x => Number(x.kode.replace(/\D/g, '')) || 0)) + 1).padStart(2, '0');
        st.pola.push({ kode, nama: f.polaBaru, berlaku: f.segmen, aturan: f.isi, contoh: `Konten lepas ${f.tanggal}`, status: 'uji', catatan: '' });
        pola = `${kode} ${f.polaBaru}`;
      } else if (pola === 'baru') pola = '';
      const b = { id: 'BARU', tanggal: today(), segmen: f.segmen, peran: f.peran, sisi: f.sisi, kampanye: f.kampanye || 'Konten lepas', tujuan: f.isi, produk: f.produk ? { nama: f.produk, harga: '', tautan: f.tautan } : null, tampilkan: '', novel: null, novelId: '', statusNovel: '', babSumber: '', batasBab: '',
        pola, format: f.format, episode: [{ no: '1', tanggal: f.tanggal, hook: f.hook, isi: f.isi, format: f.format, status: f.status }], cta: '', kataKunci: f.kataKunci.toUpperCase(), kodePromo: f.kodePromo.toUpperCase(), caraAjakan: f.kataKunci ? 'dm' : '', jam: '', ukur: UKUR_BAWAAN[f.peran], hindari: '', sumberTrailer: '', sumber: 'lepas', status: 'aktif' };
      const r = simpanBrief(b, st, { sumber: 'lepas' });
      toast(`Konten lepas tercatat sebagai ${r.id}`);
    });
    ctx.rerender();
  } }]);
}
