/* Huit temps, page d'accueil.
   La vidéo d'ouverture tourne en boucle (14 s). Les mentions, le pointillé et la partition sont des éléments de la page,
   calés sur la vidéo par le même rythme que le film : 1,7 s posé sur les temps à mention, 0,32 s sur les autres, 0,74 s de trajet.
   Après un dépôt, rien ne part vers le serveur : la vidéo reste dans le navigateur et l'aperçu ne juge pas la danse.
   Tous les chemins sont relatifs : la même page marche sur le site privé (/) et sur GitHub Pages (/huit-temps/). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // -- les six mentions
  var VER = {
    eclat: { nom: 'Éclat', c: '#FFD9A8', h: 1, haut: true, dit: 'La plus belle récompense : un moment rare.' },
    juste: { nom: 'Très juste', c: '#B9F56A', h: .8, haut: true, dit: 'Une récompense : exactement ce qu’il fallait.' },
    bien: { nom: 'Bien', c: '#7FE0C4', h: .62, haut: true, dit: 'Propre, sans plus.' },
    flot: { nom: 'Flottement', c: '#FFC857', h: .36, dit: 'Une petite imprécision.' },
    accroc: { nom: 'Accroc', c: '#FF9A5C', h: .18, dit: 'Une erreur qui se voit.' },
    faux: { nom: 'Faux pas', c: '#FF5C8A', h: 0, dit: 'La gaffe : le moment qui coûte cher.' }
  };
  // les quatre remarques de la vidéo d'ouverture (textes d'essai, le mouvement est réel)
  var COUPS = {
    2: { v: 'flot', qui: 'L', zone: [5, 7, 9], txt: 'Bras un peu trop tendu' },   // le bras de devant (gauche), corrigé le 2026-12-02
    4: { v: 'juste', qui: 'F', zone: [6, 8, 10], txt: 'Bras souple, connexion vivante' },
    6: { v: 'accroc', qui: 'L', zone: [18, 19], txt: 'Buste qui part en arrière' },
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

  // -- le rythme du film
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
    return { k: cy.k, tau: tau, hd: cy.tb.hd, p: cy.k + cy.tb.cum[i0] + (cy.tb.cum[i0 + 1] - cy.tb.cum[i0]) * (x - i0) };
  }

  // -- la vidéo d'ouverture et ce qui se pose dessus
  var anim = $('anim'), film = $('film'), mention = $('mention'), repere = $('repere'), part = $('part'), pOl = $('p-ol'), pSvg = $('p-svg'), pTete = $('p-tete');
  var etats = [].slice.call(document.querySelectorAll('.etat')), notes = [], REP = null, dernierK = null, montre = 0, ancre = null, pw = 0, ph = 0, AW = 0, AH = 0;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function hauteur(h) { return ph - 20 - (ph - 20 - 14) * h; }
  function partition() {
    AW = anim.clientWidth; AH = anim.clientHeight; pw = part.clientWidth; ph = part.clientHeight;
    if (!notes.length) for (var i = 1; i <= 8; i++) {
      var li = document.createElement('li'), cp = COUPS[i], n = document.createElement('span'), b = document.createElement('b');
      if (cp) { n.className = 'p-note fixe'; n.setAttribute('data-v', cp.v); n.innerHTML = icone(cp.v); } else n.className = 'p-note pt0';
      b.textContent = i; li.appendChild(n); li.appendChild(b); pOl.appendChild(li); notes.push(li);
    }
    if (!pw) return;
    while (pSvg.firstChild) pSvg.removeChild(pSvg.firstChild);
    [0, .5, 1].forEach(function (h) {
      var l = document.createElementNS(SVGNS, 'line');
      l.setAttribute('x1', 0); l.setAttribute('x2', pw); l.setAttribute('y1', hauteur(h)); l.setAttribute('y2', hauteur(h));
      l.setAttribute('stroke', 'rgba(255,220,200,.10)'); l.setAttribute('stroke-width', 1); pSvg.appendChild(l);
    });
    var pts = [];
    notes.forEach(function (li, i) {
      var cp = COUPS[i + 1], y = hauteur(cp ? VER[cp.v].h : .5);
      li.firstChild.style.top = (y - (cp ? 9 : 3)) + 'px';
      pts.push(((i + .5) * pw / 8).toFixed(1) + ',' + y.toFixed(1));
    });
    var pl = document.createElementNS(SVGNS, 'polyline');
    pl.setAttribute('points', pts.join(' ')); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', 'rgba(255,217,168,.34)');
    pl.setAttribute('stroke-width', 1.3); pl.setAttribute('stroke-linejoin', 'round'); pSvg.appendChild(pl);
    pSvg.setAttribute('viewBox', '0 0 ' + pw + ' ' + ph);
    repere.setAttribute('viewBox', '0 0 ' + AW + ' ' + AH);
    dernierK = null; montre = 0; mention.classList.remove('vu');
  }
  // un point de la vidéo (1920 x 1080) vers sa place dans le cadre, qui recadre la vidéo
  function place(x, y) { var s = Math.max(AW / 1920, AH / 1080); return { x: (AW - 1920 * s) / 2 + x * s, y: (AH - 1080 * s) / 2 + y * s }; }
  function ligneDe(cp, t) { return REP && REP[cp.qui][Math.min(REP.n - 1, Math.max(0, Math.round(t * REP.fps)))]; }
  function centre(cp, ligne) {
    var o = { x: 0, y: 0 };
    cp.zone.forEach(function (i) { var q = place(ligne[2 * i], ligne[2 * i + 1]); o.x += q.x / cp.zone.length; o.y += q.y / cp.zone.length; });
    return o;
  }
  // pose la mention une fois, à côté du danseur concerné ; elle ne bouge plus ensuite
  function poser(k, t) {
    var cp = COUPS[k], ligne = ligneDe(cp, t), etroit = AW < 430, x, y;
    mention.classList.remove('vu'); remplir(mention, cp.v, cp.txt);
    var cw = mention.offsetWidth, ch = mention.offsetHeight;
    if (etroit) { x = Math.max(12, (AW - cw) / 2); y = 16; ancre = { x: AW / 2, y: y + ch + 6 }; }
    else if (ligne) {
      var mn = 1e9, mx = -1e9, c0 = centre(cp, ligne);
      for (var i = 0; i < 26; i++) { var px = place(ligne[2 * i], 0).x; if (px < mn) mn = px; if (px > mx) mx = px; }
      y = Math.max(16, Math.min(AH * .72 - ch, c0.y - ch / 2));
      if (cp.qui === 'L') { x = Math.min(AW - cw - 12, mx + 22); ancre = { x: x - 8, y: y + 13 }; }
      else { x = Math.max(14, mn - 22 - cw); ancre = { x: x + cw + 8, y: y + 13 }; }
    } else { x = cp.qui === 'L' ? AW - cw - 16 : 18; y = AH * .16; ancre = null; }
    mention.style.left = x + 'px'; mention.style.top = y + 'px';
    void mention.offsetWidth; mention.classList.add('vu');
  }
  function suivre() {
    if (!AW || etats[0].hidden) return;
    var t = film.currentTime || 0, e = etat(t), cp = COUPS[e.k], kAvant = e.k === 1 ? 8 : e.k - 1;
    if (e.k !== dernierK) { dernierK = e.k; notes.forEach(function (li, i) { li.className = i + 1 === e.k ? 'ici' : (i + 1 < e.k ? 'passe' : ''); }); }
    var q = e.p <= 8.5 ? e.p : e.p - 8;
    pTete.style.transform = 'translateX(' + ((q - .5) / 8 * pw).toFixed(1) + 'px)';
    // la mention arrive sur le temps et reste pendant le trajet suivant
    var veut = cp ? (e.tau > .1 ? e.k : 0) : (COUPS[kAvant] && e.tau < .2 ? kAvant : 0);
    if (veut !== montre) { montre = veut; if (veut) poser(veut, t); else mention.classList.remove('vu'); }
    var tenu = !!cp && !!ancre && montre === e.k && e.tau > .25 && e.tau < e.hd - .25, ligne = tenu && ligneDe(cp, t);
    repere.classList.toggle('vu', !!ligne);
    if (ligne) {
      var c0 = centre(cp, ligne), dx = ancre.x - c0.x, dy = ancre.y - c0.y, l = Math.hypot(dx, dy) || 1, rc = $('r-c'), ln = $('r-l'), col = VER[cp.v].c;
      rc.setAttribute('cx', c0.x); rc.setAttribute('cy', c0.y); rc.setAttribute('stroke', col);
      ln.setAttribute('x1', c0.x + dx / l * 18); ln.setAttribute('y1', c0.y + dy / l * 18); ln.setAttribute('x2', ancre.x); ln.setAttribute('y2', ancre.y); ln.setAttribute('stroke', col);
    }
  }
  function boucle() { suivre(); requestAnimationFrame(boucle); }

  // -- le parcours après le dépôt
  var cases = [].slice.call(document.querySelectorAll('#cases li')), gestes = [].slice.call(document.querySelectorAll('#gestes li'));
  var vignettes = [].slice.call(document.querySelectorAll('#vignettes .cadre')), cadreAtt = $('cadre-attente'), fichier = $('fichier'), depot = $('depot');
  var video = null, minuteries = [], annonce = $('annonce'), finAnnonce = 0, fil = $('fil');
  // la danse d'exemple : pour l'instant le film d'ouverture ; à remplacer par la vraie vidéo d'exemple quand elle aura les accords écrits
  var EXEMPLE = 'accueil/nuage-1280.mp4';

  function dire(t) {
    annonce.textContent = t; annonce.hidden = false;
    clearTimeout(finAnnonce); finAnnonce = setTimeout(function () { annonce.hidden = true; }, 4200);
  }
  function plus(f, ms) { minuteries.push(setTimeout(f, ms)); }
  function aller(n) {
    minuteries.forEach(clearTimeout); minuteries = [];
    etats.forEach(function (e) {
      var la = e.getAttribute('data-e') === n; e.hidden = !la; e.classList.remove('arrive');
      if (la) { void e.offsetWidth; e.classList.add('arrive'); }
    });
    fil.hidden = n === 'accueil';
    [].forEach.call(fil.children, function (li) { var p = li.getAttribute('data-pas'); li.className = p === n ? 'ici' : (['attente', 'apercu', 'compte'].indexOf(p) < ['attente', 'apercu', 'compte'].indexOf(n) ? 'fait' : ''); });
    if (n === 'accueil') { partition(); film.play().catch(function () {}); } else film.pause();
    if (n === 'attente') attente();
    var h = document.querySelector('.hero');
    if (n !== 'accueil' && h.getBoundingClientRect().top < 0) h.scrollIntoView({ behavior: calme ? 'auto' : 'smooth' });
  }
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
  // trois vraies images de la vidéo du visiteur, prises dans son navigateur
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
  [].forEach.call(document.querySelectorAll('[data-dit]'), function (b) { b.addEventListener('click', function () { dire(b.getAttribute('data-dit')); }); });
  document.querySelector('.marque').addEventListener('click', function (e) { if (etats[0].hidden) { e.preventDefault(); aller('accueil'); } });

  fetch('accueil/reperes.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.L && j.F && j.n) REP = j; }).catch(function () { /* sans repères : la mention se pose sur le côté */ });
  partition();
  if (window.ResizeObserver) new ResizeObserver(partition).observe(anim); else window.addEventListener('resize', partition);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(partition);
  if (calme) { film.removeAttribute('autoplay'); film.pause(); }
  requestAnimationFrame(boucle);
})();
