// Page d'accueil : boutons de copie, favori (bookmarklet), illustration. Aucune requete reseau.
{
  const code = (window.TTC_SCRIPT || '').trim();
  const t = document.documentElement.dataset;
  const bmCode = 'javascript:' + encodeURIComponent(code.replace(/^\/\*[\s\S]*?\*\/\s*/, ''));

  for (const pre of document.querySelectorAll('pre[data-src]')) pre.textContent = code;

  function say(btn, text) {
    const box = btn.closest('[data-msgbox]')?.querySelector('.msg') || document.querySelector('.msg');
    if (!box) return;
    box.textContent = text;
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
  }
  async function copy(btn, text, ok) {
    try { await navigator.clipboard.writeText(text); say(btn, ok); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'offscreen';
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      let done = false; try { done = document.execCommand('copy'); } catch (_) {}
      ta.remove();
      say(btn, done ? ok : t.copyfail);
    }
  }
  for (const b of document.querySelectorAll('[data-copy]')) {
    b.addEventListener('click', () => b.dataset.copy === 'bookmark'
      ? copy(b, bmCode, t.copiedbm)
      : copy(b, code, t.copied));
  }
  for (const a of document.querySelectorAll('a.bm')) {
    a.setAttribute('href', bmCode);
    a.addEventListener('click', (e) => { e.preventDefault(); say(a, t.dragme); });
  }

  // Illustration : la grille de reposts se vide pendant que le compteur monte
  const s = document.getElementById('art');
  if (s) {
    const cols = 3, rows = 2, cw = 62, ch = 74, gx = 12, x0 = 34, y0 = 104;
    let cells = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = x0 + c * (cw + gx), y = y0 + r * (ch + gx);
      cells += `<g class="c"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="6" fill="#0b0b0b" opacity=".88"/>
        <rect x="${x}" y="${y + ch - 22}" width="${cw}" height="22" rx="6" fill="#00a86b" opacity=".35"/>
        <path d="M${x + cw / 2 - 7} ${y + ch / 2 - 14} l18 11 -18 11z" fill="#fff" opacity=".9"/>
        <path d="M${x + 8} ${y + ch - 9} h12 m-4 -4 l4 4 -4 4" stroke="#fff" stroke-width="2" fill="none"/></g>`;
    }
    s.innerHTML = `
      <ellipse cx="200" cy="288" rx="170" ry="8" fill="#0b0b0b" opacity=".12"/>
      <rect x="14" y="20" width="372" height="262" rx="14" fill="#fff" stroke="#0b0b0b" stroke-width="2.5"/>
      <path d="M14 34a14 14 0 0 1 14-14h344a14 14 0 0 1 14 14v18H14z" fill="#0b0b0b"/>
      <circle cx="32" cy="37" r="4.5" fill="#ff6b6b"/><circle cx="46" cy="37" r="4.5" fill="#ffd166"/><circle cx="60" cy="37" r="4.5" fill="#00a86b"/>
      <rect x="80" y="30" width="190" height="14" rx="7" fill="#2a2a2a"/>
      <circle cx="52" cy="76" r="14" fill="#ffd6e0" stroke="#0b0b0b" stroke-width="2"/>
      <rect x="74" y="68" width="70" height="8" rx="4" fill="#0b0b0b"/><rect x="74" y="81" width="46" height="6" rx="3" fill="#bbb"/>
      <rect x="34" y="94" width="56" height="3" fill="#0b0b0b"/>
      ${cells}
      <g transform="translate(262 104)">
        <rect width="108" height="72" rx="9" fill="#0b0b0b"/>
        <rect width="108" height="72" rx="9" fill="none" stroke="#00a86b" stroke-width="2"/>
        <text x="12" y="22" fill="#fff" font-size="11" font-weight="700" font-family="system-ui,sans-serif">${t.removed || 'Supprimés'}</text>
        <text id="cnt" x="12" y="54" fill="#5fe0ad" font-size="30" font-weight="800" font-family="system-ui,sans-serif">0</text>
        <rect x="64" y="40" width="34" height="18" rx="5" fill="#00a86b"/><path d="M75 44 l8 5 -8 5z" fill="#fff"/>
      </g>`;
    const cs = [...s.querySelectorAll('.c')], cnt = s.querySelector('#cnt');
    let n = 0, total = 0;
    const step = () => {
      if (n < cs.length) { cs[n].style.transition = 'opacity .5s'; cs[n].style.opacity = '.08'; n++; total++; cnt.textContent = total; }
      else { cs.forEach((c) => { c.style.opacity = '1'; }); n = 0; }
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { for (let i = 0; i < 4; i++) step(); }
    else setInterval(step, 900);
  }
}
