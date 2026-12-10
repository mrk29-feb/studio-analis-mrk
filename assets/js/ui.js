import { esc } from './util.js?v=2';

// Modal sederhana. actions: [{label, cls, onClick(close) -> bool|void}]
export function modal(title, bodyHtml, actions = [{ label: 'Tutup' }], { wide = false } = {}) {
  const root = document.getElementById('modal-root');
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" style="${wide ? 'width:min(1100px,100%)' : ''}"><header><h2 style="margin:0">${esc(title)}</h2><button class="btn ghost small" data-x>✕</button></header><div class="body"></div><footer></footer></div>`;
  const body = bg.querySelector('.body');
  if (typeof bodyHtml === 'string') body.innerHTML = bodyHtml; else body.appendChild(bodyHtml);
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  bg.querySelector('[data-x]').onclick = close;
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  const foot = bg.querySelector('footer');
  for (const a of actions) {
    const b = document.createElement('button');
    b.className = `btn ${a.cls || ''}`; b.textContent = a.label;
    b.onclick = async () => { const r = a.onClick ? await a.onClick(close, body) : undefined; if (r !== false) close(); };
    foot.appendChild(b);
  }
  root.appendChild(bg);
  return { el: bg, body, close };
}

export function confirmBox(teks, onYes, yesLabel = 'Ya, lanjutkan') {
  modal('Konfirmasi', `<p>${esc(teks)}</p>`, [{ label: 'Batal' }, { label: yesLabel, cls: 'primary', onClick: () => onYes() }]);
}

export function subTabs(container, tabs, current, onPick) {
  const wrap = document.createElement('div');
  wrap.className = 'tabs-sub';
  for (const [key, label] of tabs) {
    const b = document.createElement('button');
    b.textContent = label; if (key === current) b.classList.add('on');
    b.onclick = () => onPick(key);
    wrap.appendChild(b);
  }
  container.appendChild(wrap);
  return wrap;
}
