// Penerima blok serbaguna: BRIEF, LAPOR, DATA-*, POLA, TREN.
import { findBlocks, parseBrief, parseLapor, parseDataIG, parseDataLynk, parseDataKK, parsePola, parseTren, validateBrief } from './blocks.js?v=2';
import { getState, update, nextId, idBase, idRev, idNum, findBrief } from './store.js?v=2';
import { today } from './util.js?v=2';

export function previewBlocks(text) {
  return findBlocks(text).map(b => {
    const r = { type: b.type, versi: b.versi, raw: b.raw, error: b.error };
    try {
      if (b.type === 'BRIEF-INTEL') { r.obj = parseBrief(b); r.val = validateBrief(r.obj); r.label = `Brief ${r.obj.id || '?'} · ${r.obj.kampanye || ''}`; }
      else if (b.type === 'LAPOR-INTEL') { r.obj = parseLapor(b); r.label = `LAPOR ${r.obj.id} · ${r.obj.posting.length} posting`; }
      else if (b.type === 'DATA-IG') { r.obj = parseDataIG(b); r.label = `Data IG ${r.obj.tanggalData} (${r.obj.periode} hari)`; }
      else if (b.type === 'DATA-LYNK') { r.obj = parseDataLynk(b); r.label = `Data lynk ${r.obj.tanggalData} · ${r.obj.produk.length} produk`; }
      else if (b.type === 'DATA-KK') { r.obj = parseDataKK(b); r.label = `Data KaryaKarsa ${r.obj.novelId} ${r.obj.tanggalData} · ${r.obj.bab.length} bab`; }
      else if (b.type === 'POLA-INTEL') { r.obj = parsePola(b); r.label = `Pola ${r.obj.kode} · ${r.obj.nama}`; }
      else if (b.type === 'TREN') { r.obj = parseTren(b); r.label = `Tren ${r.obj.tanggal} · ${r.obj.ide.length} ide`; }
      else if (b.type === 'TRAILER-NOVEL') { r.label = 'Blok TRAILER-NOVEL (simpan lewat SUMBER_TRAILER di brief 00xB)'; r.skip = true; }
    } catch (e) { r.error = String(e.message || e); }
    return r;
  });
}

// menyimpan brief sesuai aturan ID; mengembalikan pesan
export function simpanBrief(obj, st, { sumber = 'tempel' } = {}) {
  const b = JSON.parse(JSON.stringify(obj));
  b.episode.forEach(e => { e.status = e.status || 'rencana'; e.tautan = e.tautan || ''; });
  b.status = b.status || 'aktif'; b.sumber = b.sumber || sumber; b.dibuat = b.dibuat || today();
  if (!b.id || /^baru$/i.test(b.id)) {
    const id = String(Math.max(st.config.idTerakhir || 0, ...st.briefs.map(x => idNum(x.id))) + 1).padStart(3, '0');
    b.id = id; st.briefs.push(b); st.config.idTerakhir = Number(id);
    return { ok: true, id, msg: `Brief baru diberi ID ${id}.` };
  }
  const base = idBase(b.id).toUpperCase();
  const i = st.briefs.findIndex(x => idBase(x.id).toUpperCase() === base);
  if (i < 0) {
    st.briefs.push(b); st.config.idTerakhir = Math.max(st.config.idTerakhir || 0, idNum(b.id));
    return { ok: true, id: b.id, msg: `Brief ${b.id} ditambahkan.` };
  }
  const lama = st.briefs[i];
  if (idRev(b.id) < idRev(lama.id)) return { ok: false, id: b.id, msg: `Brief ${b.id} dilewati: sudah ada versi lebih baru (${lama.id}).` };
  // pertahankan status episode yang tanggal & formatnya sama
  b.episode.forEach(e => { const o = lama.episode.find(x => x.tanggal === e.tanggal && (x.format || '') === (e.format || '') && x.no === e.no); if (o) { e.status = o.status; e.tautan = o.tautan; } });
  b.dibuat = lama.dibuat; st.briefs[i] = b;
  return { ok: true, id: b.id, msg: idRev(b.id) > idRev(lama.id) ? `Brief ${lama.id} diganti revisi ${b.id}.` : `Brief ${b.id} diperbarui.` };
}

export function simpanBlocks(items) {
  const pesan = [];
  update(st => {
    for (const r of items) {
      if (r.error || r.skip || !r.obj) { if (r.error) pesan.push(`✗ ${r.type}: ${r.error}`); continue; }
      if (r.type === 'BRIEF-INTEL') { if (r.val?.err.length) { pesan.push(`✗ Brief ${r.obj.id}: ${r.val.err.join(' ')}`); continue; } const res = simpanBrief(r.obj, st); pesan.push((res.ok ? '✓ ' : '• ') + res.msg); }
      else if (r.type === 'LAPOR-INTEL') {
        const i = st.laporan.findIndex(l => idBase(l.id).toUpperCase() === idBase(r.obj.id).toUpperCase() && l.tanggalData === r.obj.tanggalData && l.waktuUkur === r.obj.waktuUkur);
        if (i >= 0) st.laporan[i] = r.obj; else st.laporan.push(r.obj);
        const b = st.briefs.find(x => idBase(x.id).toUpperCase() === idBase(r.obj.id).toUpperCase());
        if (b) for (const p of r.obj.posting) { const e = b.episode.find(x => String(x.no) === String(p.no) && (!p.tanggal || x.tanggal === p.tanggal)) || b.episode.find(x => String(x.no) === String(p.no)); if (e) { e.status = 'dilapor'; if (p.tautan) e.tautan = p.tautan; } }
        pesan.push(`✓ LAPOR ${r.obj.id} disimpan (${r.obj.posting.length} posting)${b ? '' : ' — brief belum ada di dashboard'}.`);
      }
      else if (r.type.startsWith('DATA-')) {
        const key = { 'DATA-IG': 'ig', 'DATA-LYNK': 'lynk', 'DATA-KK': 'kk' }[r.type];
        const arr = st.data[key];
        const same = x => x.tanggalData === r.obj.tanggalData && (key !== 'kk' || x.novelId === r.obj.novelId) && (key === 'kk' || x.periode === r.obj.periode);
        const i = arr.findIndex(same);
        const obj = { ...r.obj, sumber: r.obj.sumber || 'tempel blok' };
        if (i >= 0) arr[i] = obj; else arr.push(obj);
        pesan.push(`✓ ${r.label} ${i >= 0 ? 'diperbarui' : 'disimpan'}.`);
      }
      else if (r.type === 'POLA-INTEL') {
        const i = st.pola.findIndex(p => p.kode === r.obj.kode);
        if (i >= 0) st.pola[i] = { ...st.pola[i], ...r.obj }; else st.pola.push({ ...r.obj, status: 'uji', catatan: '' });
        pesan.push(`✓ Pola ${r.obj.kode} ${i >= 0 ? 'diperbarui' : 'ditambahkan'}.`);
      }
      else if (r.type === 'TREN') {
        for (const ide of r.obj.ide) st.tren.push({ id: Math.random().toString(36).slice(2, 9), tanggal: r.obj.tanggal || today(), status: 'baru', ...ide });
        pesan.push(`✓ ${r.obj.ide.length} ide tren ditambahkan.`);
      }
    }
  });
  return pesan;
}
