/* Huit temps, page d'accueil (version 6, 2026-12-02).
   La vidéo d'ouverture tourne en boucle (14 s). Les mentions, le pointillé et la portée des 8 temps sont des éléments de la page,
   calés sur la vidéo par le même rythme que le film : 1,7 s posé sur les temps à mention, 0,32 s sur les autres, 0,74 s de trajet.
   Un clic sur un temps de la portée ramène la vidéo au début de ce temps.
   Après un dépôt, rien ne part vers le serveur : la vidéo reste dans le navigateur et l'aperçu ne juge pas la danse.
   Tous les chemins sont relatifs : la même page marche sur le site privé (/) et sur GitHub Pages (/huit-temps/). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vitrine = !!document.querySelector('meta[name="huit-temps-mode"][content="vitrine"]');

  // -- les six mentions
  var VER = {
    eclat: { nom: 'Éclat', h: 1 }, juste: { nom: 'Très juste', h: .8 }, bien: { nom: 'Bien', h: .62 },
    flot: { nom: 'Flottement', h: .36 }, accroc: { nom: 'Accroc', h: .18 }, faux: { nom: 'Faux pas', h: 0 }
  };
  // les quatre remarques de la vidéo d'ouverture (textes d'essai, le mouvement est réel)
  // temps 2 : le bras de devant (gauche) du leader ; temps 6 : buste du leader penché de 20 à 24° vers sa partenaire (mesuré le 2026-12-02)
  var COUPS = {
    2: { v: 'flot', qui: 'L', zone: [5, 7, 9], txt: 'Bras un peu trop tendu' },
    4: { v: 'juste', qui: 'F', zone: [6, 8, 10], txt: 'Bras souple, connexion vivante' },
    6: { v: 'accroc', qui: 'L', zone: [18, 19], txt: 'Buste penché sur sa partenaire' },
    8: { v: 'eclat', qui: 'F', zone: [12, 14, 16], txt: 'Ancrage posé, pile sur le temps' }
  };

  function etoile4(x, y, r) {
    var a = r * .14, b = r * .46;
    return 'M' + x + ' ' + (y - r) + 'C' + (x + a) + ' ' + (y - b) + ' ' + (x + b) + ' ' + (y - a) + ' ' + (x + r) + ' ' + y +
      'C' + (x + b) + ' ' + (y + a) + ' ' + (x + a) + ' ' + (y + b) + ' ' + x + ' ' + (y + r) +
      'C' + (x - a) + ' ' + (y + b) + ' ' + (x - b) + ' ' + (y + a) + ' ' + (x - r) + ' ' + y +
      'C' + (x - b) + ' ' + (y - a) + ' ' + (x - a) + ' ' + (y - b) + ' ' + x + ' ' + (y - r) + 'Z';
  }
  function etoile5() {
    var o = [];
    for (var i = 0; i < 10; i++) { var r = i % 2 ? 4.1 : 9.4, a = -Math.PI / 2 + i * Math.PI / 5; o.push((12 + r * Math.cos(a)).toFixed(2) + ',' + (12.6 + r * Math.sin(a)).toFixed(2)); }
    return o.join(' ');
  }
  var GL = {
    eclat: '<path class="plein" d="' + etoile4(10.5, 13.5, 8.5) + '"/><path class="plein p2" d="' + etoile4(19.6, 5.4, 3.7) + '"/><path class="plein p3" d="' + etoile4(4.4, 4.6, 2.3) + '"/>',
    juste: '<polygon class="plein" points="' + etoile5() + '"/>',
    bien: '<path class="trace" pathLength="1" d="M4.5 12.8l5 5L19.5 7"/>',
    flot: '<path class="trace" pathLength="1" d="M3 12c3-4.4 6-4.4 9 0s6 4.4 9 0"/>',
    accroc: '<path class="trace" pathLength="1" d="M12 4.2v9.6"/><circle class="plein p2" cx="12" cy="18.8" r="1.6"/>',
    faux: '<path class="trace" pathLength="1" d="M6 6l12 12"/><path class="trace t2" pathLength="1" d="M18 6L6 18"/>'
  };
  var NBE = { eclat: 12, juste: 7, bien: 4 };
  function icone(v) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + GL[v] + '</svg>'; }
  // le contenu d'une mention ; les étincelles reçoivent leur angle par le style (la politique du site refuse les styles écrits en HTML)
  function remplir(el, v, txt) {
    el.setAttribute('data-v', v);
    el.innerHTML = '<span class="m-glyphe">' + icone(v) + '</span><span class="m-nom"></span>' + (txt ? '<span class="m-txt"></span>' : '');
    el.querySelector('.m-nom').textContent = VER[v].nom;
    if (txt) el.querySelector('.m-txt').textContent = txt;
    var g = el.querySelector('.m-glyphe'), n = NBE[v] || 0;
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i'); p.className = 'pt';
      p.style.setProperty('--a', Math.round(i * 360 / n + (i % 2) * 14) + 'deg');
      p.style.setProperty('--d', (15 + (i * 7) % 12) + 'px');
      p.style.setProperty('--t', (.2 + (i % 4) * .08).toFixed(2) + 's');
      g.appendChild(p);
    }
  }

  // -- le rythme du film (identique au film lemo)
  var HV = 1.7, HN = .32, TT = .74, VS = .035;
  function table(hd) {
    var n = 280, cum = [0], s = 0;
    for (var i = 0; i < n; i++) {
      var u = ((i + .5) / n * (hd + TT) - hd) / TT, bell = u > 0 ? Math.pow(Math.sin(Math.PI * Math.pow(u, 1.45)), 2) : 0;
      s += VS + (1 - VS) * bell; cum.push(s);
    }
    for (i = 0; i <= n; i++) cum[i] /= s;
    return { dur: hd + TT, cum: cum, n: n, hd: hd };
  }
  var TV = table(HV), TN = table(HN), CY = [], TOT = 0;
  for (var k = 1; k <= 8; k++) { var tb = COUPS[k] ? TV : TN; CY.push({ k: k, t0: TOT, tb: tb }); TOT += tb.dur; }
  function etat(t) {
    t = ((t % TOT) + TOT) % TOT;
    var cy = CY[0];
    for (var i = 7; i >= 0; i--) if (t >= CY[i].t0) { cy = CY[i]; break; }
    var tau = t - cy.t0, x = tau / cy.tb.dur * cy.tb.n, i0 = Math.min(cy.tb.n - 1, Math.floor(x));
    return { k: cy.k, tau: tau, hd: cy.tb.hd, dur: cy.tb.dur, p: cy.k + cy.tb.cum[i0] + (cy.tb.cum[i0 + 1] - cy.tb.cum[i0]) * (x - i0) };
  }

  // -- la scène et la portée
  var anim = $('anim'), film = $('film'), mention = $('mention'), repere = $('repere'), barre = $('temps'), pause = $('pause');
  var etats = [].slice.call(document.querySelectorAll('.etat')), REP = null, AW = 0, AH = 0, montre = 0, ancre = null, dernierK = null, btns = [];

  for (var b = 1; b <= 8; b++) (function (k) {
    var cp = COUPS[k], el = document.createElement('button');
    el.type = 'button'; el.className = 'b' + (cp ? ' coup' : '');
    if (cp) el.setAttribute('data-v', cp.v);
    el.style.setProperty('--h', cp ? VER[cp.v].h : .5);
    el.setAttribute('aria-label', 'Revoir le temps ' + k + (cp ? ' : ' + VER[cp.v].nom : ''));
    el.innerHTML = '<span class="sig">' + (cp ? icone(cp.v) : '') + '</span><span class="num">' + k + '</span>';
    el.addEventListener('click', function () { allerTemps(k); });
    barre.appendChild(el); btns.push(el);
  })(b);

  function allerTemps(k) {
    montre = 0; mention.classList.remove('vu'); repere.classList.remove('vu');
    try { film.currentTime = CY[k - 1].t0 + .02; } catch (e) { /* rien */ }
    if (!calme) jouer(true);
  }
  function jouer(oui) {
    if (oui) film.play().catch(function () {}); else film.pause();
    pause.setAttribute('aria-label', oui ? 'Mettre l’animation en pause' : 'Relancer l’animation');
    pause.innerHTML = oui ? '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><rect x="2" y="1.5" width="3.4" height="11" rx="1"/><rect x="8.6" y="1.5" width="3.4" height="11" rx="1"/></svg>'
      : '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M3 1.8v10.4a.8.8 0 001.2.7l8.4-5.2a.8.8 0 000-1.4L4.2 1.1A.8.8 0 003 1.8z"/></svg>';
  }
  pause.addEventListener('click', function () { jouer(film.paused); });

  function taille() { AW = anim.clientWidth; AH = anim.clientHeight; repere.setAttribute('viewBox', '0 0 ' + AW + ' ' + AH); montre = 0; mention.classList.remove('vu'); }
  // un point de la vidéo (1920 x 1080) vers sa place dans la scène, qui recadre la vidéo
  function place(x, y) { var s = Math.max(AW / 1920, AH / 1080); return { x: (AW - 1920 * s) / 2 + x * s, y: (AH - 1080 * s) / 2 + y * s }; }
  function ligneDe(cp, t) { return REP && REP[cp.qui][Math.min(REP.n - 1, Math.max(0, Math.round(t * REP.fps)))]; }
  function centre(cp, ligne) {
    var o = { x: 0, y: 0 };
    cp.zone.forEach(function (i) { var q = place(ligne[2 * i], ligne[2 * i + 1]); o.x += q.x / cp.zone.length; o.y += q.y / cp.zone.length; });
    return o;
  }
  // pose la mention une fois, à côté du danseur concerné, sans sortir de la scène
  function poser(k, t) {
    var cp = COUPS[k], ligne = ligneDe(cp, t), etroit = AW < 430, x, y;
    mention.classList.remove('vu'); remplir(mention, cp.v, cp.txt);
    var cw = mention.offsetWidth, ch = mention.offsetHeight;
    if (etroit) { x = Math.max(12, (AW - cw) / 2); y = 16; ancre = { x: AW / 2, y: y + ch + 6 }; }
    else if (ligne) {
      var mn = 1e9, mx = -1e9, c0 = centre(cp, ligne);
      for (var i = 0; i < 26; i++) { var px = place(ligne[2 * i], 0).x; if (px < mn) mn = px; if (px > mx) mx = px; }
      y = Math.max(16, Math.min(AH * .7 - ch, c0.y - ch / 2));
      if (cp.qui === 'L') { x = Math.min(AW - cw - 24, mx + 22); ancre = { x: x - 8, y: y + 13 }; }
      else { x = Math.max(14, mn - 22 - cw); ancre = { x: x + cw + 8, y: y + 13 }; }
    } else { x = cp.qui === 'L' ? AW - cw - 24 : 18; y = AH * .2; ancre = null; }
    mention.style.left = x + 'px'; mention.style.top = y + 'px';
    void mention.offsetWidth; mention.classList.add('vu');
  }
  function suivre() {
    if (!AW || etats[0].hidden) return;
    var t = film.currentTime || 0, e = etat(t), cp = COUPS[e.k], kAvant = e.k === 1 ? 8 : e.k - 1;
    if (e.k !== dernierK) { dernierK = e.k; btns.forEach(function (el, i) { el.classList.toggle('ici', i + 1 === e.k); }); }
    var q = e.p <= 8.5 ? e.p : e.p - 8;
    barre.style.setProperty('--p', ((q - .5) / 8).toFixed(4));
    var veut = cp ? (e.tau > .1 ? e.k : 0) : (COUPS[kAvant] && e.tau < .2 ? kAvant : 0);
    if (veut !== montre) { montre = veut; if (veut) poser(veut, t); else mention.classList.remove('vu'); }
    var tenu = !!cp && !!ancre && montre === e.k && e.tau > .25 && e.tau < e.hd - .25, ligne = tenu && ligneDe(cp, t);
    repere.classList.toggle('vu', !!ligne);
    if (ligne) {
      var c0 = centre(cp, ligne), dx = ancre.x - c0.x, dy = ancre.y - c0.y, l = Math.hypot(dx, dy) || 1, rc = $('r-c'), ln = $('r-l'), col = getComputedStyle(mention).color;
      rc.setAttribute('cx', c0.x); rc.setAttribute('cy', c0.y); rc.setAttribute('stroke', col);
      ln.setAttribute('x1', c0.x + dx / l * 18); ln.setAttribute('y1', c0.y + dy / l * 18); ln.setAttribute('x2', ancre.x); ln.setAttribute('y2', ancre.y); ln.setAttribute('stroke', col);
    }
  }
  function boucle() { suivre(); requestAnimationFrame(boucle); }

  // -- le parcours après le dépôt
  var site = $('site'), fil = $('fil'), cases = [].slice.call(document.querySelectorAll('#cases li')), gestes = [].slice.call(document.querySelectorAll('#gestes li'));
  var vignettes = [].slice.call(document.querySelectorAll('#vignettes .cadre')), cadreAtt = $('cadre-attente'), fichier = $('fichier'), depot = $('depot');
  var video = null, minuteries = [], annonce = $('annonce'), finAnnonce = 0, ORDRE = ['attente', 'apercu', 'compte'];
  // la danse d'exemple : pour l'instant le film d'ouverture ; à remplacer par la vraie vidéo d'exemple quand elle aura les accords écrits
  var EXEMPLE = 'accueil/nuage-1280.mp4';

  function dire(t) {
    annonce.textContent = t; annonce.hidden = false;
    clearTimeout(finAnnonce); finAnnonce = setTimeout(function () { annonce.hidden = true; }, 4200);
  }
  function plus(f, ms) { minuteries.push(setTimeout(f, ms)); }
  // change d'étape ; garde une trace dans l'historique pour que le bouton Retour du navigateur reste dans le parcours
  function aller(n, sansHistoire) {
    minuteries.forEach(clearTimeout); minuteries = [];
    if (!sansHistoire) { if (n === 'accueil') history.replaceState(null, ''); else history.pushState({ etape: n }, ''); }
    etats.forEach(function (e) {
      var la = e.getAttribute('data-e') === n; e.hidden = !la; e.classList.remove('arrive');
      if (la) { void e.offsetWidth; e.classList.add('arrive'); }
    });
    site.classList.toggle('parcours', n !== 'accueil');
    fil.hidden = n === 'accueil';
    [].forEach.call(fil.children, function (li) { var p = li.getAttribute('data-pas'); li.className = p === n ? 'ici' : (ORDRE.indexOf(p) < ORDRE.indexOf(n) ? 'fait' : ''); });
    if (n === 'accueil') { taille(); if (!calme) jouer(true); } else film.pause();
    if (n === 'attente') attente();
    var h = document.querySelector('[data-e="' + n + '"] h2');
    if (h) h.focus({ preventScroll: true });
    if (n !== 'accueil') window.scrollTo({ top: 0, behavior: calme ? 'auto' : 'smooth' });
  }
  window.addEventListener('popstate', function (e) { aller(e.state && e.state.etape ? e.state.etape : 'accueil', true); });
  function attente() {
    cases.forEach(function (c) { c.className = ''; }); gestes.forEach(function (g) { g.className = ''; });
    if (video) { try { video.currentTime = 0; video.play().catch(function () {}); } catch (e) { /* rien */ } }
    if (calme) { cases.forEach(function (c) { c.className = 'plein-c'; }); gestes.forEach(function (g) { g.className = 'fait'; }); return; }
    cases.forEach(function (c, i) { plus(function () { c.className = 'plein-c'; }, 900 + i * 620); });
    plus(function () { gestes[0].className = 'fait'; }, 1100);
    plus(function () { gestes[1].className = 'fait'; }, 4300);
    plus(function () { gestes[2].className = 'fait'; saisir(); }, 6000);
    plus(function () { aller('apercu'); }, 7000);
  }
  // trois vraies images de la vidéo, prises dans le navigateur
  function saisir() {
    if (!video || !video.videoWidth || !isFinite(video.duration)) return;
    var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = video.src;
    var fois = [.15, .5, .85].map(function (k) { return k * video.duration; }), i = 0;
    function suivant() { if (i < 3) { try { v.currentTime = fois[i]; } catch (e) { /* rien */ } } }
    v.addEventListener('seeked', function () {
      try {
        var c = document.createElement('canvas'); c.width = 480; c.height = Math.round(480 * v.videoHeight / v.videoWidth);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        var im = new Image(), boite = vignettes[i], s = Math.round(fois[i]); im.alt = ''; im.src = c.toDataURL('image/jpeg', .8);
        var vide = boite.querySelector('.vide'); if (vide) vide.remove();
        var vieux = boite.querySelector('img'); if (vieux) vieux.remove();
        boite.insertBefore(im, boite.firstChild); boite.querySelector('.et').textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
      } catch (e) { /* l'image ne vient pas : la case reste vide */ }
      i++; suivant();
    });
    v.addEventListener('loadeddata', suivant);
  }
  // pose la vidéo (celle du visiteur ou celle d'exemple) dans le cadre d'attente, puis lance le découpage
  function charger(src, exemple) {
    try {
      if (video && /^blob:/.test(video.src)) URL.revokeObjectURL(video.src);
      video = document.createElement('video'); video.muted = true; video.loop = true; video.playsInline = true; video.src = src;
      var vide = cadreAtt.querySelector('.vide'); if (vide) vide.remove();
      var vieux = cadreAtt.querySelector('video'); if (vieux) vieux.remove();
      cadreAtt.insertBefore(video, cadreAtt.firstChild);
      video.addEventListener('error', function () { dire('La vidéo ne s’affiche pas ici. L’aperçu continue sans image.'); });
    } catch (e) { video = null; }
    $('att-qui').textContent = exemple ? 'la danse d’exemple' : 'ta danse';
    $('att-sur').textContent = exemple ? 'Danse d’exemple' : 'Aperçu en préparation';
    aller('attente');
  }
  function recevoir(f) {
    if (!f) return;
    if (!/^video\//.test(f.type)) { dire('Ce fichier n’est pas une vidéo. Choisis un fichier vidéo.'); return; }
    if (f.size > 300 * 1024 * 1024) { dire('Cette vidéo dépasse 300 Mo. Raccourcis-la, puis réessaie.'); return; }
    charger(URL.createObjectURL(f), false);
  }

  depot.addEventListener('click', function () { fichier.click(); });
  fichier.addEventListener('change', function () { recevoir(fichier.files[0]); fichier.value = ''; });
  ['dragenter', 'dragover'].forEach(function (n) { depot.addEventListener(n, function (e) { e.preventDefault(); depot.classList.add('dessus'); }); });
  ['dragleave', 'drop'].forEach(function (n) { depot.addEventListener(n, function (e) { e.preventDefault(); depot.classList.remove('dessus'); }); });
  depot.addEventListener('drop', function (e) { recevoir(e.dataTransfer && e.dataTransfer.files[0]); });
  $('exemple').addEventListener('click', function () { charger(EXEMPLE, true); });
  $('passer').addEventListener('click', function () { saisir(); aller('apercu'); });
  [].forEach.call(document.querySelectorAll('[data-etat]'), function (b) { b.addEventListener('click', function () { aller(b.getAttribute('data-etat')); }); });
  document.querySelector('.marque').addEventListener('click', function (e) { if (etats[0].hidden) { e.preventDefault(); aller('accueil'); } });
  $('ferme').hidden = !vitrine;

  fetch('accueil/reperes.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.L && j.F && j.n) REP = j; }).catch(function () { /* sans repères : la mention se pose sur le côté */ });
  taille();
  if (window.ResizeObserver) new ResizeObserver(taille).observe(anim); else window.addEventListener('resize', taille);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(taille);
  if (calme) { film.removeAttribute('autoplay'); jouer(false); }
  requestAnimationFrame(boucle);
})();
