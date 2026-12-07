/*
 * Nettoyeur de reposts TikTok - supprime toutes tes republications, une par une, automatiquement.
 * Outil independant, sans lien avec TikTok. Licence MIT.
 *
 * Mode d'emploi :
 *   1. Sur ordinateur, connecte-toi a https://www.tiktok.com (Chrome, Edge ou Firefox).
 *   2. Va sur ton profil, onglet "Republications" (Reposts), et ouvre la PREMIERE publication.
 *   3. Ouvre la console : F12 (Mac : Cmd+Option+J), onglet "Console".
 *      Si Chrome refuse de coller, tape d'abord :  allow pasting  puis Entree.
 *   4. Colle tout ce fichier, Entree. Dans le panneau en haut a droite, choisis la vitesse
 *      puis clique "Demarrer" (le meme bouton sert a arreter).
 *
 * Pour chaque publication : survol de "Vous avez republie" -> clic "Republie" ->
 * clic "Supprimer la republication" -> verification -> publication suivante.
 *
 * Securite : ce script n'envoie aucune donnee, ne fait aucune requete reseau, ne lit ni
 * mot de passe ni identifiant de connexion, et ne stocke rien hormis un drapeau de session (sessionStorage,
 * efface a la fermeture de l'onglet). Il ne fait que cliquer sur des boutons de la page.
 */
(() => {
  if (window.__ttRepostCleaner) { console.log('Deja charge.'); return; }
  window.__ttRepostCleaner = true;

  const CFG = {
    pauseAction: 300,      // ms entre deux clics (modifie par le choix de vitesse)
    pauseVideo: 400,       // ms apres changement de video
    pauseLongue: 20000,    // pause toutes les N suppressions
    pauseToutesLes: 60,
    maxEchecsSuite: 6,     // arret si N videos de suite sans repost trouve
  };

  // Textes possibles (FR + EN + quelques autres) du bouton qui ANNULE un repost
  const RE_REMOVE = /(remove repost|undo repost|delete repost|(supprimer|annuler|retirer|enlever|effacer) (la |le |ce |cette |ma |mon )?(republication|repost|partage)|ne plus republier|eliminar (el |la )?(repost|republicaci)|quitar repost|repost entfernen|rimuovi repost)/i;

  const sleep = (ms) => new Promise(r => setTimeout(r, ms + Math.random() * ms * 0.3));
  // Attend qu'une condition soit vraie (verifie toutes les 80 ms) au lieu d'une pause fixe
  async function waitFor(fn, timeout) {
    const end = Date.now() + timeout;
    for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) return null; await new Promise(r => setTimeout(r, 80)); }
  }
  // Vitesses : pauses (ms) entre les actions et pause anti-blocage
  const SPEEDS = {
    normal: { pauseAction: 700, pauseVideo: 800, pauseLongue: 30000, pauseToutesLes: 40 },
    rapide: { pauseAction: 300, pauseVideo: 400, pauseLongue: 20000, pauseToutesLes: 60 },
    turbo:  { pauseAction: 200, pauseVideo: 250, pauseLongue: 12000, pauseToutesLes: 50 },
  };
  let running = false, removed = 0, skipped = 0, failed = 0;

  // ---------- Panneau ----------
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#111;color:#fff;font:13px/1.4 system-ui,sans-serif;padding:12px 14px;border-radius:10px;box-shadow:0 4px 20px #0008;width:260px';
  box.innerHTML = `
    <div style="font-weight:600;margin-bottom:6px">Suppression des reposts</div>
    <div>Supprimés : <b id="ttc-n">0</b> · Ignorés : <b id="ttc-s">0</b> · Échecs : <b id="ttc-f">0</b></div>
    <div id="ttc-log" style="opacity:.75;margin:6px 0;min-height:34px;font-size:12px">Ouvre la 1re vidéo de l'onglet Republications, puis Démarrer.</div>
    <label style="display:block;margin-bottom:8px">Vitesse :
      <select id="ttc-speed" style="background:#222;color:#fff;border:1px solid #555;border-radius:5px;padding:3px">
        <option value="normal">Normale (prudent)</option><option value="rapide" selected>Rapide</option><option value="turbo">Turbo (risque de blocage)</option>
      </select></label>
    <button id="ttc-go" style="background:#fe2c55;color:#fff;border:0;border-radius:6px;padding:6px 12px;cursor:pointer;min-width:96px">Démarrer</button>`;
  document.body.appendChild(box);
  const $ = (id) => box.querySelector(id);
  const log = (m) => { $('#ttc-log').textContent = m; console.log('[reposts]', m); };
  // Seul stockage : un drapeau de session (efface a la fermeture de l'onglet) pour savoir si la page s'est rechargee
  const store = { sget: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
                  sset: (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} } };
  const upd = () => { $('#ttc-n').textContent = removed; $('#ttc-s').textContent = skipped; $('#ttc-f').textContent = failed; };

  // ---------- Utilitaires DOM ----------
  const visible = (el) => {
    if (!el || box.contains(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  const label = (el) => [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-e2e'), el.innerText]
    .filter(Boolean).join(' ').trim();
  const clickables = () => [...document.querySelectorAll('button,[role="button"],[role="menuitem"],a,div[tabindex],[data-e2e]')].filter(visible);

  // Pendant nos clics, empeche tout lien <a> de changer de page (le bouton est dans un lien vers le profil)
  let guard = false;
  window.addEventListener('click', (e) => {
    if (guard && e.target.closest && e.target.closest('a[href]')) e.preventDefault();
  }, true);
  function realClick(el) {
    if (el.tagName === 'A') { console.log('[reposts] clic sur un lien refusé'); return; }
    guard = true; setTimeout(() => { guard = false; }, 50);
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      const r = el.getBoundingClientRect();
      const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: t.endsWith('down') ? 1 : 0, pointerType: 'mouse', isPrimary: true, pointerId: 1 };
      el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, o) : new MouseEvent(t, o));
    }
  }

  // Element cliquable le plus proche d'un element texte
  const clickTarget = (el) => {
    const b = el.closest('button,[role="button"],[role="menuitem"]');
    return (b && (b.innerText || '').trim().length < 60) ? b : el;
  };
  const desc = (el) => '<' + el.tagName.toLowerCase() + '> "' + ((el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40)) + '"';

  // Cherche "annuler le repost" : boutons + n'importe quel texte visible
  function findRemoveButton() {
    // 1) le texte lui-meme (element le plus precis, pas le cadre autour)
    const el = findByText(RE_REMOVE, 60);
    if (el) return clickTarget(el);
    // 2) bouton icone avec aria-label / title
    for (const a of document.querySelectorAll('[aria-label],[title]')) {
      const l = (a.getAttribute('aria-label') || a.getAttribute('title') || '');
      if (l.length < 60 && RE_REMOVE.test(l) && visible(a)) return clickTarget(a);
    }
    return null;
  }

  function hover(el) {
    for (const t of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'])
      el.dispatchEvent(new MouseEvent(t, { bubbles: t.indexOf('enter') < 0, cancelable: true, view: window }));
  }

  function closeMenus() {
    // on "sort" la souris des menus (pas de touche Echap simulee : elle fait planter TikTok)
    const v = document.querySelector('video');
    if (v) hover(v);
  }

  function videoId() {
    const m = location.href.match(/\/(?:video|photo)\/(\d+)/);
    return m ? m[1] : location.href;
  }

  // Bouton "publication suivante" : la fleche du bas, a droite de la video.
  // On evite les fleches du carrousel des posts photo (elles sont sur l'image, plus a gauche).
  function nextButtons() {
    const sel = ['[data-e2e="arrow-right"]', '[data-e2e*="arrow-down" i]', '[data-e2e*="arrow" i]',
                 'button[aria-label*="next video" i]', 'button[aria-label*="vidéo suivante" i]',
                 'button[aria-label*="next" i]', 'button[aria-label*="suivant" i]'];
    const out = [];
    for (const s of sel) for (const e of document.querySelectorAll(s)) {
      const b = e.closest('button,[role="button"]') || e;
      if (visible(b) && !out.includes(b) && !/up|haut|prev|précéd|left|gauche/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('data-e2e') || ''))) out.push(b);
    }
    const c = (b) => b.getBoundingClientRect();
    // le plus a droite, puis le plus bas
    return out.sort((a, b) => (Math.round(c(b).left / 20) - Math.round(c(a).left / 20)) || (c(b).top - c(a).top));
  }

  async function nextVideo() {
    const before = videoId();
    for (const btn of nextButtons().slice(0, 3)) {
      realClick(btn);
      if (await waitFor(() => videoId() !== before, 2500)) return true;
    }
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40, bubbles: true }));
    return !!(await waitFor(() => videoId() !== before, 3000));
  }

  // Trouve l'element visible le plus petit dont le texte correspond
  function findByText(re, maxLen = 40, root = document.body) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n, best = null;
    while ((n = w.nextNode())) {
      const x = n.nodeValue.trim();
      if (x && x.length <= maxLen && re.test(x) && visible(n.parentElement)) { best = n.parentElement; break; }
    }
    return best;
  }

  // Pastille "You reposted" / "2 reposted" / "Vous avez republié"
  const RE_PILL = /^(you reposted|\d+[\d.,kKmM]*\s*reposted|reposted by|(vous avez|tu as|vous aviez) (republi|repost|partag)|(\d+[\d.,kKmM]*|une|un)\s*(personnes?\s*|utilisateurs?\s*)?(ont |a )?(republi|repost)|(republi|repost)(é|e)e?s?\s*(par|\d)|\d+[\d.,kKmM]*\s*(republications?|reposts?))/i;
  // Bouton de la fenetre au survol : "Reposted" / "Republié"
  const RE_BTN = /^(reposted|republi(é|e)e?s?|repost(é|e)e?s?|republication|reposteado|repostato)$/i;

  async function hoverChain(el) {
    // survole l'element et ses parents proches (TikTok ecoute parfois sur le conteneur)
    let e = el;
    for (let i = 0; i < 4 && e; i++, e = e.parentElement) hover(e);
  }

  // Tente de retirer le repost de la video courante
  const findRb = () => { const e = findByText(RE_BTN, 30); return e ? clickTarget(e) : null; };

  // Une tentative : survol pastille -> "Reposted/Republié" -> "Remove repost/Supprimer…"
  // Renvoie 'ok' (verifie), 'absent' (pas de repost a toi), ou 'echec'
  async function attempt(slow) {
    const pa = slow ? Math.max(800, CFG.pauseAction * 3) : CFG.pauseAction;
    const pill = findByText(RE_PILL, 60);
    if (!pill) return 'absent';
    const before = (pill.innerText || '').trim();
    console.log('[reposts] mention trouvée :', desc(pill));
    await hoverChain(pill);
    let rb = await waitFor(findRb, 1500);
    if (!rb) { hover(pill); rb = await waitFor(findRb, 1500); }
    if (!rb) { console.log('[reposts] pas de bouton "Republié" à ton nom dans la fenêtre'); closeMenus(); return 'absent'; }
    console.log('[reposts] clic sur', desc(rb));
    const target = clickTarget(rb);
    hover(target);
    let rm = await waitFor(findRemoveButton, 200);
    if (!rm) { await sleep(pa); realClick(target); rm = await waitFor(findRemoveButton, 2500); }
    if (!rm) { closeMenus(); log('Bouton "Supprimer la republication" introuvable'); return 'echec'; }
    await sleep(Math.min(pa, 300));
    console.log('[reposts] clic sur', desc(rm));
    hover(rm);
    realClick(rm);
    await sleep(Math.max(150, pa));
    const confirm = clickables().find(e => /^(remove|supprimer|retirer|confirm|confirmer|ok|oui|yes)$/i.test((e.innerText || '').trim()));
    if (confirm) { realClick(confirm); await sleep(pa); }
    closeMenus();
    // Verification : la pastille disparait ou change (ex. "2 republiés" -> "1"), sinon plus de bouton "Republié"
    const changed = await waitFor(() => { const p = findByText(RE_PILL, 60); return !p || (p.innerText || '').trim() !== before; }, 3000);
    if (changed) return 'ok';
    const p2 = findByText(RE_PILL, 60);
    if (p2) { await hoverChain(p2); const still = await waitFor(() => findRb() || findRemoveButton(), 1200); closeMenus(); if (!still) return 'ok'; }
    return 'echec';
  }

  // Ralentit automatiquement si TikTok n'enregistre pas les suppressions
  function slowDown() {
    const order = ['turbo', 'rapide', 'normal'];
    const sel = $('#ttc-speed'); const i = order.indexOf(sel.value);
    if (i < order.length - 1) { sel.value = order[i + 1]; Object.assign(CFG, SPEEDS[sel.value]); log('TikTok ne suit pas : passage en vitesse ' + sel.value); }
  }

  async function unrepostCurrent() {
    let r = await attempt(false);
    if (r === 'echec') { log('Non confirmé, nouvel essai plus lent…'); await sleep(1500); r = await attempt(true); if (r !== 'ok') { r = 'echec'; slowDown(); } }
    return r;
  }

  async function run() {
    if (!/\/(video|photo)\//.test(location.href) && !document.querySelector('video')) {
      log("Ouvre d'abord une vidéo de l'onglet Republications."); running = false; setBtn('idle'); return;
    }
    let echecs = 0;
    while (running) {
      const id = videoId();
      log(`Vidéo ${id}…`);
      await sleep(CFG.pauseVideo);
      // attend que la video soit affichee (pastille "You reposted" ou autre contenu) - max 2,5 s
      await waitFor(() => findByText(RE_PILL, 50), 2500);
      if (!running) break;
      const res = await unrepostCurrent();
      if (!/\/(video|photo)\//.test(location.href)) { log("La vidéo s'est fermée : rouvre la 1re vidéo de l'onglet Republications et relance."); break; }
      if (res === 'echec') { failed++; echecs = 0; log(`Échec (${id}) : le repost est toujours là`); }
      else if (res === 'ok') {
        removed++; echecs = 0; log(`Repost supprimé (${id})`);
        if (removed % CFG.pauseToutesLes === 0) { log(`Pause anti-blocage ${Math.round(CFG.pauseLongue/1000)} s…`); await sleep(CFG.pauseLongue); }
      } else {
        skipped++; echecs++; log(`Pas de repost à toi sur cette vidéo (${id})`);
        if (echecs >= CFG.maxEchecsSuite) { log(`Arrêt : ${echecs} vidéos de suite sans repost. Terminé ?`); break; }
      }
      upd();
      if (!running) break;
      const moved = await nextVideo();
      if (!moved) { log('Plus de vidéo suivante : terminé (ou recharge la page et relance).'); break; }
    }
    running = false; upd(); store.sset('ttc-running', null); setBtn('idle');
    log(`Fini. ${removed} repost(s) supprimé(s). Recharge la page pour vérifier.`);
  }

  const applySpeed = () => Object.assign(CFG, SPEEDS[$('#ttc-speed').value]);
  $('#ttc-speed').onchange = applySpeed;
  // Un seul bouton : Démarrer <-> Arrêter
  let busy = false;
  function setBtn(state) {
    const b = $('#ttc-go');
    const look = { idle: ['Démarrer', '#fe2c55', false], run: ['Arrêter', '#444', false], stopping: ['Arrêt…', '#444', true] }[state];
    b.textContent = look[0]; b.style.background = look[1]; b.disabled = look[2]; b.style.opacity = look[2] ? '.6' : '1';
    busy = state !== 'idle';
  }
  $('#ttc-go').onclick = () => {
    if (!busy) { applySpeed(); store.sset('ttc-running', $('#ttc-speed').value); running = true; setBtn('run'); run(); }
    else if (running) { running = false; setBtn('stopping'); log('Arrêt demandé…'); }
  };
  upd();
  // La page s'est rechargee pendant un nettoyage ? -> on propose une vitesse plus lente
  const was = store.sget('ttc-running');
  store.sset('ttc-running', null);
  const slower = { turbo: 'rapide', rapide: 'normal', normal: 'normal' };
  if (was && slower[was]) {
    $('#ttc-speed').value = slower[was];
    log(`La page s'est rechargée en vitesse ${was} : vitesse passée en ${slower[was]}. Rouvre le 1er repost, puis Démarrer.`);
  } else {
    log("Prêt. Ouvre la 1re vidéo de l'onglet Republications, puis Démarrer.");
  }
})();
