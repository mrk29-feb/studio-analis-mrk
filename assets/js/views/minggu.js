import { getState, update } from '../store.js?v=5';
import { kartuHari, statusOf, idOf } from '../planner.js?v=5';
import { findBlocks, parseRencana } from '../blocks.js?v=5';
import { esc, today, addDays, mondayOf, fmtTgl, fmtTglPendek, HARI, toast } from '../util.js?v=5';
import { modal } from '../ui.js?v=5';

let mulai = null;

export function render(el, ctx) {
  const s = getState();
  mulai = mulai || mondayOf(today());
  const days = Array.from({ length: 7 }, (_, i) => addDays(mulai, i));
  const rc = s.rencana[mulai];
  const cache = {};
  el.innerHTML = `<div class="sec-head"><div><h1>Minggu Ini</h1><div class="muted">${fmtTgl(days[0])} – ${fmtTgl(days[6])} · disusun otomatis dari ritme, novel, dan produk yang dipromosikan</div></div>
    <div class="row"><button class="btn small" id="prev">← Minggu lalu</button><button class="btn small" id="now">Minggu ini</button><button class="btn small" id="next">Minggu depan →</button></div></div>
    <div class="card" style="margin-bottom:14px"><div class="row between"><div><b>Arahan dari Ruang Analis</b><div class="small muted">${rc ? `${rc.fokus ? 'Fokus: ' + esc(rc.fokus) + ' · ' : ''}${rc.kartu.length} penyesuaian kartu · ${rc.lewati.length} dilewati` : 'Belum ada untuk minggu ini. Tempel blok RENCANA-MINGGUAN yang dikirim di chat setiap Minggu malam.'}</div></div>
      <div class="row"><button class="btn primary" id="tempel">Tempel rencana dari chat</button>${rc ? '<button class="btn ghost small" id="hapus">Hapus arahan</button>' : ''}</div></div>
      ${rc?.catatan.length ? `<div class="small" style="margin-top:6px">${rc.catatan.map(esc).join('<br>')}</div>` : ''}</div>
    <div class="row" style="margin-bottom:10px"><span class="small">Ritme:</span><select id="mode" style="width:auto"><option value="penuh" ${(s.config.ritmeMode || 'penuh') === 'penuh' ? 'selected' : ''}>Penuh (Reels setiap hari)</option><option value="minimum" ${s.config.ritmeMode === 'minimum' ? 'selected' : ''}>Minimum (minggu sibuk)</option></select></div>
    <div class="grid" id="days"></div>`;
  el.querySelector('#prev').onclick = () => { mulai = addDays(mulai, -7); ctx.rerender(); };
  el.querySelector('#next').onclick = () => { mulai = addDays(mulai, 7); ctx.rerender(); };
  el.querySelector('#now').onclick = () => { mulai = mondayOf(today()); ctx.rerender(); };
  el.querySelector('#mode').onchange = e => { update(st => { st.config.ritmeMode = e.target.value; }); ctx.rerender(); };
  el.querySelector('#tempel').onclick = () => tempelRencana(ctx);
  el.querySelector('#hapus')?.addEventListener('click', () => { update(st => { delete st.rencana[mulai]; }); ctx.rerender(); });
  const box = el.querySelector('#days');
  for (const d of days) {
    const cards = kartuHari(d, cache);
    const div = document.createElement('div');
    div.className = 'card';
    if (d === today()) div.style.border = '2px solid var(--orange)';
    div.innerHTML = `<div class="row between"><b>${HARI[days.indexOf(d)]}, ${fmtTglPendek(d)}</b><button class="btn small ghost" data-d="${d}">Buka →</button></div>
      ${s.momen.filter(m => m.tanggal === d).map(m => `<div class="small" style="color:var(--plum)">★ ${esc(m.nama)}</div>`).join('')}
      <table class="t" style="margin-top:6px">${cards.map(c => { const st = statusOf(c); return `<tr><td style="width:110px" class="small muted">${esc(c.format)}</td><td>${esc(c.judul)}${c.opsional ? ' <span class="tiny muted">(opsional)</span>' : ''}${idOf(c) ? ` <span class="tiny muted">${esc(idOf(c))}</span>` : ''}</td><td style="width:120px"><span class="chip ${st === 'lewat' ? 'batal' : st}">${esc({ rencana: 'belum', terbit: 'diposting', dilapor: 'ada hasil', lewat: 'dilewati' }[st] || st)}</span></td></tr>`; }).join('') || '<tr><td class="muted">Tidak ada konten.</td></tr>'}</table>`;
    div.querySelector('[data-d]').onclick = () => ctx.go('hariini', { tanggal: d });
    box.appendChild(div);
  }
}

function tempelRencana(ctx) {
  const body = document.createElement('div');
  body.innerHTML = `<p class="small muted">Tempel seluruh blok <code>===RENCANA-MINGGUAN v1===</code> dari chat Ruang Analis.</p><textarea id="t" class="mono" style="min-height:220px"></textarea>`;
  modal('Tempel rencana mingguan', body, [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: () => {
    const bl = findBlocks(body.querySelector('#t').value).find(b => b.type === 'RENCANA-MINGGUAN');
    if (!bl) { toast('Blok RENCANA-MINGGUAN tidak ditemukan', 'err'); return false; }
    const r = parseRencana(bl);
    const key = mondayOf(r.minggu || today());
    update(st => { st.rencana[key] = r; });
    mulai = key;
    toast(`Arahan minggu ${fmtTglPendek(key)} tersimpan`);
    ctx.rerender();
  } }]);
}
