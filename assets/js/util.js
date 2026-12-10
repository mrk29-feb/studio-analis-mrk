// Utilitas umum: tanggal, angka, DOM, SVG sederhana.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ---------- tanggal (semua dalam string YYYY-MM-DD, zona lokal) ----------
export function iso(d) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
export function parseIso(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function today() { return iso(new Date()); }
export function addDays(s, n) { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); }
export function diffDays(a, b) { return Math.round((parseIso(b) - parseIso(a)) / 86400000); }
export function mondayOf(s) { const d = parseIso(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return iso(d); }
export const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export function weekdayIdx(s) { return (parseIso(s).getDay() + 6) % 7; }
export function fmtTgl(s, withDay = false) {
  if (!s) return '-';
  const d = parseIso(s);
  const t = `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  return withDay ? `${HARI_PENDEK[weekdayIdx(s)]}, ${t}` : t;
}
export function fmtTglPendek(s) { const d = parseIso(s); return `${d.getDate()} ${BULAN[d.getMonth()]}`; }

// ---------- angka ----------
export function num(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (s === '' || s === '-') return null;
  const n = Number(s.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}
// angka gaya Indonesia: "1.614" -> 1614, "41,7%" -> 41.7, "1,2 rb" -> 1200
export function numId(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim().toLowerCase().replace('%', '').replace(/\s+/g, ' ');
  if (s === '' || s === '-') return null;
  let mult = 1;
  if (/\s?(rb|ribu|k)$/.test(s)) { mult = 1000; s = s.replace(/\s?(rb|ribu|k)$/, ''); }
  else if (/\s?(jt|juta|m)$/.test(s)) { mult = 1e6; s = s.replace(/\s?(jt|juta|m)$/, ''); }
  s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n * mult : null;
}
export function fmtNum(n, dec = 0) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  return n.toLocaleString('id-ID', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
export function fmtPct(n, dec = 1) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  return `${fmtNum(n * 100, dec)}%`;
}
export function fmtRp(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  return 'Rp' + n.toLocaleString('id-ID');
}
export function ratio(a, b) { return (a == null || !b) ? null : a / b; }

// ---------- notifikasi kecil ----------
export function toast(msg, kind = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3800);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Disalin ke papan klip'); }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Disalin ke papan klip'); } catch { toast('Gagal menyalin, salin manual', 'err'); }
    ta.remove();
  }
}

export function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- SVG grafik garis kecil ----------
// series: [{name, values:[n|null], dashed}], labels: [str]
export function lineChart(series, labels, { height = 180, yFmt = v => fmtNum(v), title = '' } = {}) {
  const W = 560, H = height, padL = 44, padR = 12, padT = 16, padB = 28;
  const all = series.flatMap(s => s.values).filter(v => v != null);
  if (!all.length) return `<div class="muted small">Belum ada data untuk grafik.</div>`;
  const max = Math.max(...all, 1), min = 0;
  const n = labels.length;
  const x = i => padL + (n <= 1 ? (W - padL - padR) / 2 : i * (W - padL - padR) / (n - 1));
  const y = v => padT + (H - padT - padB) * (1 - (v - min) / (max - min || 1));
  const colors = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
  let g = '';
  for (let k = 0; k <= 3; k++) {
    const v = min + (max - min) * k / 3, yy = y(v);
    g += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" class="grid"/><text x="${padL - 6}" y="${yy + 4}" class="ax" text-anchor="end">${esc(yFmt(v))}</text>`;
  }
  labels.forEach((l, i) => { g += `<text x="${x(i)}" y="${H - 8}" class="ax" text-anchor="middle">${esc(l)}</text>`; });
  series.forEach((s, si) => {
    const pts = s.values.map((v, i) => v == null ? null : [x(i), y(v)]);
    let d = '', started = false;
    pts.forEach(p => { if (!p) { started = false; return; } d += (started ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' '; started = true; });
    const col = colors[si % colors.length];
    g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.2" ${s.dashed ? 'stroke-dasharray="5 4"' : ''}/>`;
    pts.forEach((p, i) => { if (p) g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="${col}"><title>${esc(s.name)} · ${esc(labels[i])}: ${esc(yFmt(s.values[i]))}</title></circle>`; });
  });
  const legend = series.length > 1 ? `<div class="legend">${series.map((s, si) => `<span><i style="background:${colors[si % colors.length]}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `<figure class="chart">${title ? `<figcaption>${esc(title)}</figcaption>` : ''}<svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg>${legend}</figure>`;
}

// batang horizontal sederhana
export function barList(items, { fmt = v => fmtNum(v) } = {}) {
  const max = Math.max(...items.map(i => i.value || 0), 1);
  return `<div class="bars">${items.map(i => `<div class="bar-row"><span class="bar-label">${esc(i.label)}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.max(2, (i.value || 0) / max * 100)}%"></span></span><span class="bar-val">${esc(fmt(i.value))}</span></div>`).join('')}</div>`;
}

export function uid() { return Math.random().toString(36).slice(2, 10); }
