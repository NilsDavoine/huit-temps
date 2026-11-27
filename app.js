/* Huit temps — l'appli.
   Elle parle à un « moteur » qui rend toujours le même état (voir moteur/analyse.py) :
     - le moteur local, sur ce PC, analyse une vraie vidéo ;
     - le moteur de démonstration rejoue une analyse déjà faite, rangée dans demo/demo.json.
   Tout le texte qui vient du moteur est posé avec textContent, jamais avec innerHTML. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const app = $('.app'), ecrans = $('#ecrans'), frise = $('#frise');
  const prec = $('#prec'), suiv = $('#suiv'), annonce = $('#annonce');
  const NS = 'http://www.w3.org/2000/svg';
  const MOTEUR_LOCAL = 'http://127.0.0.1:8787';
  const MODE_D_EMPLOI = 'https://github.com/NilsDavoine/huit-temps#readme';
  const DUREE_MAX = 180, POIDS_MAX = 300 * 1024 * 1024;
  // Les os du squelette : paires de points. Ordre des 13 points : tête, épaules, coudes, mains, hanches, genoux, pieds.
  const OS = [[0, 1], [0, 2], [1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [1, 7], [2, 8], [7, 8], [7, 9], [9, 11], [8, 10], [10, 12]];
  const ETATS = { revoir: 'À travailler', bien: 'Bien', cache: 'Non visible', vu: 'Relevé' };
  const POINTS = ['Tête', 'Épaule gauche', 'Épaule droite', 'Coude gauche', 'Coude droit', 'Main gauche', 'Main droite', 'Hanche gauche', 'Hanche droite', 'Genou gauche', 'Genou droit', 'Pied gauche', 'Pied droit'];

  const tc = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ','); };
  const fr = (v, n = 1) => v.toFixed(n).replace('.', ',');
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const copie = (o) => JSON.parse(JSON.stringify(o));

  /* ------------------------------------------------------------------ les deux moteurs */
  function moteurLocal(base) {
    let id = null;
    const appel = async (chemin, opts) => {
      let r;
      try { r = await fetch(base + chemin, opts); }
      catch (e) { throw new Error('Je n’arrive plus à joindre le moteur. Vérifie que sa fenêtre est toujours ouverte.'); }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erreur || 'Le moteur a refusé la demande.');
      return d;
    };
    const json = (corps) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    return {
      nom: 'local',
      url: (f) => (f ? `${base}/fichiers/${id}/${f}` : ''),
      async envoyer(fichier) {
        const d = await appel('/api/travaux', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Nom': encodeURIComponent(fichier.name) }, body: fichier });
        id = d.id;
        return d;
      },
      lancer: (choix) => appel(`/api/travaux/${id}/lancer`, json(choix)),
      etat: () => appel(`/api/travaux/${id}`),
      corriger: (morceau, releve, squelette) => appel(`/api/travaux/${id}/corrections`, json({ morceau, releve, squelette })),
      demander: (question, historique, morceau) => appel(`/api/travaux/${id}/questions`, json({ question, historique, morceau })),
      // On recommence : le moteur arrête l'ancienne analyse et efface sa vidéo.
      oublier() { if (id) fetch(`${base}/api/travaux/${id}`, { method: 'DELETE', keepalive: true }).catch(() => {}); id = null; },
    };
  }

  function moteurDemo() {
    let fin = null, t0 = 0;
    const PRETS = [3.5, 9.5, 16], BILAN = 22;   // secondes après le lancement
    const charger = async () => {
      if (!fin) {
        const r = await fetch('demo/demo.json');
        if (!r.ok) throw new Error('Je n’arrive pas à charger la danse d’exemple.');
        fin = await r.json();
      }
      return fin;
    };
    const vue = (t) => {
      const e = copie(fin);
      const faits = PRETS.filter((p) => t >= p).length;
      e.estimation = BILAN;
      e.progres = Math.min(1, t / BILAN);
      e.phase = t >= BILAN ? 'fini' : 'analyse';
      if (t < 1.2) e.morceaux = [];
      e.morceaux.forEach((m, k) => { if (t < PRETS[k]) Object.assign(m, { pret: false, titre: '', releves: [] }); });
      if (t < BILAN) e.bilan = null;
      const etat = (debut, finEtape) => (t >= finEtape ? 'fait' : t >= debut ? 'cours' : 'attente');
      e.etapes[0].etat = etat(0, 1.2); if (t < 1.2) e.etapes[0].detail = '';
      e.etapes[1].etat = etat(1.2, 2.4); if (t < 2.4) e.etapes[1].detail = '';
      e.etapes[2].etat = etat(2.4, PRETS[PRETS.length - 1]); e.etapes[2].detail = t >= 2.4 ? `${faits} sur ${PRETS.length}` : '';
      e.etapes[3].etat = etat(PRETS[PRETS.length - 1], BILAN);
      return e;
    };
    return {
      nom: 'demo',
      url: (f) => (f ? 'demo/' + f : ''),
      async envoyer() { const e = copie(await charger()); Object.assign(e, { phase: 'choix', morceaux: [], bilan: null }); return e; },
      async lancer() { t0 = performance.now(); return vue(0); },
      async etat() { return vue((performance.now() - t0) / 1000); },
      async corriger() { return { ok: true }; },
      oublier() {},
      // La danse d'exemple n'a pas de moteur : le coach y rejoue trois réponses écrites à l'avance.
      async demander(question) {
        await new Promise((ok) => setTimeout(ok, 900));
        const prevue = (fin.coach || []).find((c) => c.q === question);
        if (prevue) return { reponse: prevue.r, morceaux: prevue.morceaux };
        return { reponse: 'Sur cette danse d’exemple, je réponds seulement aux trois questions proposées. Avec le moteur branché, je réponds à tout ce qui concerne ta danse.', morceaux: [] };
      },
    };
  }

  /* ------------------------------------------------------------------ l'état de l'appli */
  const S = {
    local: null,            // le moteur local, s'il répond
    moteur: null,           // le moteur de l'analyse en cours
    e: null,                // dernier état reçu
    liste: [],              // les écrans, dans l'ordre
    i: 0,
    t0: 0, p: 0, est: 30,
    fiche: { role: 'leader', niveau: 'Novice' },
    choix: { toi: null, partenaire: null },
    gele: null,             // { sec, m, r, idx, sq } quand l'image est arrêtée sur une remarque
    sonde: 0, pannes: 0, occupe: false,
    coach: [], coachOccupe: false,   // la discussion avec le coach
    tour: 0,                // change à chaque nouvelle analyse : une réponse d'un ancien tour est jetée
    dit: { premier: false, bilan: false },
    etapesVues: '',
  };

  const refaireListe = () => { S.liste = $$('.ecran', ecrans); };
  const premierMorceau = () => S.liste.findIndex((s) => s.dataset.type === 'morceau' && s.dataset.pret === '1');
  const peut = (j) => {
    const sec = S.liste[j];
    if (!sec) return false;
    switch (sec.dataset.type) {
      case 'accueil': return true;
      case 'moi': return !!S.e;
      case 'charge': return !!S.e && S.e.phase !== 'choix';
      case 'morceau': return sec.dataset.pret === '1';
      case 'bilan': return !!(S.e && S.e.bilan);
      default: return false;
    }
  };
  // Le premier écran ouvrable après (ou avant) celui-ci : un morceau pas encore prêt ne bloque pas le chemin vers la suite.
  const voisin = (sens) => {
    for (let j = S.i + sens; j >= 0 && j < S.liste.length; j += sens) if (peut(j)) return j;
    return -1;
  };

  let tAnnonce = 0;
  function dire(texte) {
    annonce.textContent = texte;
    annonce.classList.add('vue');
    clearTimeout(tAnnonce);
    tAnnonce = setTimeout(() => annonce.classList.remove('vue'), 2800);
  }

  function maj() {
    const zone = S.liste[S.i] ? S.liste[S.i].dataset.type : 'accueil';
    app.dataset.zone = zone;
    prec.disabled = voisin(-1) < 0;
    suiv.disabled = voisin(1) < 0;
    if (suiv.disabled) suiv.classList.remove('appel');
    $$('.onglet').forEach((o) => {
      const v = o.dataset.vers;
      o.disabled = v === 'morceaux' ? premierMorceau() < 0 : v === 'bilan' ? !(S.e && S.e.bilan) : false;
      const ici = v === 'morceaux' ? zone === 'morceau' : v === 'bilan' ? zone === 'bilan' : (zone === 'accueil' || zone === 'moi' || zone === 'charge');
      if (ici) o.setAttribute('aria-current', 'page'); else o.removeAttribute('aria-current');
    });
    $$('button', frise).forEach((b) => {
      const j = S.liste.indexOf(b._sec);
      b.disabled = !peut(j);
      b.setAttribute('aria-current', j === S.i ? 'true' : 'false');
    });
  }

  function aller(j) {
    if (j < 0 || j >= S.liste.length || !peut(j)) return;
    degeler();
    S.i = j;
    S.liste.forEach((sec, k) => {
      sec.classList.toggle('avant', k < j);
      sec.classList.toggle('ici', k === j);
      sec.classList.toggle('apres', k > j);
    });
    $$('video', ecrans).forEach((v) => v.pause());
    const sec = S.liste[j];
    if (sec.dataset.type === 'morceau') {
      const v = $('video', sec);
      try { v.currentTime = 0; } catch (e) { /* la vidéo n'est pas encore chargée */ }
      lire(sec);
    }
    suiv.classList.remove('appel');
    maj();
    // Si l'élément qui avait le focus vient de disparaître, on le pose sur le titre du nouvel écran.
    const actif = document.activeElement, ecranActif = actif && actif.closest ? actif.closest('.ecran') : null;
    if (!actif || actif === document.body || actif.disabled || (ecranActif && ecranActif !== sec)) {
      const titre = $('h1, h2', sec);
      if (titre) { titre.tabIndex = -1; titre.focus({ preventScroll: true }); }
    }
  }

  /* ------------------------------------------------------------------ accueil : la fiche et le dépôt */
  const depot = $('#depot'), champ = $('#fichier'), depotMsg = $('#depot-msg');

  $$('.choix').forEach((c) => c.addEventListener('click', () => {
    const cle = c.dataset.role ? 'role' : 'niveau';
    S.fiche[cle] = c.dataset[cle];
    $$(`.choix[data-${cle}]`).forEach((x) => x.setAttribute('aria-pressed', x === c ? 'true' : 'false'));
  }));

  function refus(texte, lien) {
    depotMsg.textContent = texte;
    if (lien) {
      const a = el('a', null, ' Mode d’emploi');
      a.href = MODE_D_EMPLOI; a.target = '_blank'; a.rel = 'noopener'; a.style.color = 'inherit';
      depotMsg.append(a);
    }
    depotMsg.hidden = false;
  }

  const dureeDe = (fichier) => new Promise((ok) => {
    const v = document.createElement('video'), adresse = URL.createObjectURL(fichier);
    const fin = (d) => { URL.revokeObjectURL(adresse); ok(d); };
    v.preload = 'metadata';
    v.onloadedmetadata = () => fin(v.duration);
    v.onerror = () => fin(null);
    setTimeout(() => fin(null), 4000);
    v.src = adresse;
  });

  async function recevoir(fichier) {
    depotMsg.hidden = true;
    if (!S.local) {
      refus('Sur cette page, le moteur d’analyse n’est pas branché. Je peux seulement te montrer une danse d’exemple. Pour analyser ta vidéo, lance le moteur sur ton PC.', true);
      return;
    }
    if (fichier.size > POIDS_MAX) return refus(`Ta vidéo pèse ${Math.round(fichier.size / 1e6)} Mo. La limite est de 300 Mo.`);
    const duree = await dureeDe(fichier);
    if (Number.isFinite(duree) && duree > DUREE_MAX + 1) return refus(`Ta vidéo dure ${fr(duree / 60)} minutes. La limite est de 3 minutes.`);
    demarrer(S.local, fichier);
  }

  depot.addEventListener('click', () => { depotMsg.hidden = true; if (S.local) champ.click(); else demarrer(moteurDemo(), null); });
  champ.addEventListener('change', () => { if (champ.files[0]) recevoir(champ.files[0]); champ.value = ''; });
  $('#voir-exemple').addEventListener('click', () => { depotMsg.hidden = true; demarrer(moteurDemo(), null); });
  ['dragenter', 'dragover'].forEach((n) => depot.addEventListener(n, (ev) => { ev.preventDefault(); depot.classList.add('survol'); }));
  ['dragleave', 'drop'].forEach((n) => depot.addEventListener(n, (ev) => { ev.preventDefault(); depot.classList.remove('survol'); }));
  depot.addEventListener('drop', (ev) => { const f = ev.dataTransfer && ev.dataTransfer.files[0]; if (f) recevoir(f); });
  // Une vidéo lâchée à côté de la zone ne doit pas remplacer la page.
  ['dragover', 'drop'].forEach((n) => window.addEventListener(n, (ev) => ev.preventDefault()));

  function remettreAZero() {
    S.tour++;
    clearInterval(S.sonde);
    if (S.moteur) S.moteur.oublier();
    degeler();
    $$('.e-seg', ecrans).forEach((s) => { $$('video', s).forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); }); s.remove(); });
    frise.replaceChildren();
    $$('.repere').forEach((r) => r.remove());
    Object.assign(S, { e: null, i: 0, t0: 0, p: 0, pannes: 0, occupe: false, etapesVues: '', choix: { toi: null, partenaire: null }, dit: { premier: false, bilan: false } });
    fermerCoach();
    S.coach = [];
    $('#coach-fil').replaceChildren();
    $('#coach-bouton').hidden = true;
    app.dataset.analyse = '';
    app.style.setProperty('--p', 0);
    $('#pct').textContent = '0';
    $('#etapes').replaceChildren();
    $('#ch-erreur').hidden = true;
    $('#voir-debut').hidden = true;
    $('#ch-sur').textContent = 'Analyse en cours';
    $('#ch-titre').innerHTML = 'Je regarde <em>ta danse.</em>';
    $('#lancer').disabled = true;
    $('#moi-effacer').hidden = true;
    $('#moi-msg').textContent = 'Touche-toi sur l’image. Je ne suivrai que toi et ton partenaire.';
    refaireListe();
  }

  async function demarrer(moteur, fichier) {
    remettreAZero();
    const moi = S.tour;
    S.moteur = moteur;
    depot.classList.add('attente');
    $('#voir-exemple').disabled = $('#brancher').disabled = true;
    $('#depot-titre').textContent = fichier ? 'Je reçois ta vidéo' : 'J’ouvre la danse d’exemple';
    try {
      const e = await moteur.envoyer(fichier);
      if (moi !== S.tour) return;
      S.e = e;
      app.style.setProperty('--arn', (e.video.largeur / e.video.hauteur).toFixed(4));
      const img = $('#moi-image');
      img.src = moteur.url(e.premiere_image);
      aller(1);
    } catch (err) {
      if (moi === S.tour) refus(err.message);
    } finally {
      depot.classList.remove('attente');
      $('#voir-exemple').disabled = $('#brancher').disabled = false;
      textesDuDepot();
    }
  }

  /* ------------------------------------------------------------------ « c'est toi ? » */
  const moiScene = $('#moi-scene');
  function poserRepere(qui, point) {
    // Le repère ne capte pas les clics : en position fermée, les deux danseurs sont collés,
    // et toucher le partenaire ne doit pas retirer son propre repère. On efface avec le bouton prévu.
    const r = el('span', 'repere');
    r.dataset.qui = qui;
    r.dataset.nom = qui === 'toi' ? 'Toi' : 'Partenaire';
    r.style.left = point[0] * 100 + '%';
    r.style.top = point[1] * 100 + '%';
    moiScene.append(r);
  }
  function majChoix() {
    const { toi, partenaire } = S.choix;
    $('#moi-msg').textContent = !toi ? 'Touche-toi sur l’image. Je ne suivrai que toi et ton partenaire.'
      : !partenaire ? 'Noté. Touche maintenant ton partenaire. S’il n’est pas à l’image, lance l’analyse.'
        : 'Parfait. Je ne regarderai que vous deux.';
    $('#lancer').disabled = !toi;
    $('#moi-effacer').hidden = !toi && !partenaire;
  }
  function designer(point) {
    if (!S.e || S.e.phase !== 'choix') return;
    const qui = !S.choix.toi ? 'toi' : !S.choix.partenaire ? 'partenaire' : null;
    if (!qui) return;
    S.choix[qui] = point;
    poserRepere(qui, point);
    majChoix();
  }
  const borne = (v) => Math.min(1, Math.max(0, v));
  moiScene.addEventListener('click', (ev) => {
    const b = moiScene.getBoundingClientRect();
    designer([borne((ev.clientX - b.left) / b.width), borne((ev.clientY - b.top) / b.height)]);
  });
  // Au clavier : un viseur qu'on déplace aux flèches et qu'on valide avec Entrée.
  const viseur = $('#viseur');
  let vise = [0.5, 0.5];
  const placerViseur = () => { viseur.style.left = vise[0] * 100 + '%'; viseur.style.top = vise[1] * 100 + '%'; viseur.hidden = false; };
  moiScene.addEventListener('blur', () => { viseur.hidden = true; });
  moiScene.addEventListener('keydown', (ev) => {
    const pas = ev.shiftKey ? 0.1 : 0.02;
    const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[ev.key];
    if (d) { vise = [borne(vise[0] + d[0]), borne(vise[1] + d[1])]; placerViseur(); ev.preventDefault(); ev.stopPropagation(); }
    else if (ev.key === 'Enter' || ev.key === ' ') { placerViseur(); designer(vise.slice()); ev.preventDefault(); }
  });
  $('#moi-effacer').addEventListener('click', () => { S.choix = { toi: null, partenaire: null }; $$('.repere').forEach((r) => r.remove()); majChoix(); });

  $('#lancer').addEventListener('click', async () => {
    const bouton = $('#lancer'), moi = S.tour;
    bouton.disabled = true;
    try {
      const e = await S.moteur.lancer({ toi: S.choix.toi, partenaire: S.choix.partenaire, role: S.fiche.role, niveau: S.fiche.niveau });
      if (moi !== S.tour) return;
      S.t0 = performance.now();
      app.dataset.analyse = 'cours';
      appliquer(e);
      aller(S.liste.findIndex((s) => s.dataset.type === 'charge'));
      S.sonde = setInterval(sonder, S.moteur.nom === 'demo' ? 400 : 1000);
    } catch (err) {
      if (moi !== S.tour) return;
      $('#moi-msg').textContent = err.message;
      bouton.disabled = false;
    }
  });
  $('#voir-debut').addEventListener('click', () => aller(premierMorceau()));

  /* ------------------------------------------------------------------ suivre l'analyse */
  async function sonder() {
    if (S.occupe) return;
    S.occupe = true;
    const moi = S.tour;
    try {
      const e = await S.moteur.etat();
      if (moi !== S.tour) return;
      appliquer(e);
      S.pannes = 0;
    } catch (err) {
      if (moi === S.tour && ++S.pannes >= 5) arreter(err.message);
    } finally {
      S.occupe = false;
    }
  }

  function arreter(texte) {
    clearInterval(S.sonde);
    app.dataset.analyse = 'erreur';
    $('#ch-sur').textContent = 'Analyse arrêtée';
    $('#ch-titre').innerHTML = 'Quelque chose <em>a coincé.</em>';
    const zone = $('#ch-erreur');
    zone.textContent = texte + ' Les morceaux déjà prêts restent lisibles. Pour recommencer, retourne à l’accueil.';
    zone.hidden = false;
  }

  function appliquer(e) {
    S.e = e;
    S.est = e.estimation || S.est;
    // 1. les étapes
    const cle = JSON.stringify(e.etapes);
    if (cle !== S.etapesVues) {
      S.etapesVues = cle;
      $('#etapes').replaceChildren(...e.etapes.map((et) => {
        const li = el('li'); li.dataset.etat = et.etat;
        const corps = el('span', null, et.texte);
        if (et.detail) corps.append(el('small', null, et.detail));
        li.append(el('i'), corps);
        return li;
      }));
    }
    $('#ch-duree').textContent = S.moteur.nom === 'demo' ? 'Danse d’exemple : cette analyse a déjà été faite.'
      : e.morceaux.length ? `Environ ${Math.max(1, Math.round(S.est / 60))} min pour toute la danse. Les morceaux arrivent un par un.` : '';
    // 2. les morceaux : on fabrique les écrans dès que le découpage est connu, on les remplit quand ils sont prêts
    if (e.morceaux.length && !$('.e-seg', ecrans)) creerMorceaux(e.morceaux);
    e.morceaux.forEach((m) => {
      const sec = $(`.e-seg[data-n="${m.n}"]`, ecrans);
      if (sec && m.pret && sec.dataset.pret !== '1') remplir(sec, m);
    });
    if (premierMorceau() >= 0 && !S.dit.premier) {
      S.dit.premier = true;
      $('#voir-debut').hidden = false;
      $('#coach-bouton').hidden = false;
      if (S.liste[S.i].dataset.type !== 'charge') dire('Le premier morceau est prêt');
    }
    // 3. le bilan
    if (e.bilan && !S.dit.bilan) {
      S.dit.bilan = true;
      ecrireBilan(e);
      dire('Ton bilan est prêt');
      $('#ch-sur').textContent = 'Analyse terminée';
      $('#ch-titre').innerHTML = 'C’est <em>prêt.</em>';
    }
    if (e.phase === 'fini') { clearInterval(S.sonde); app.dataset.analyse = 'fini'; }
    if (e.phase === 'erreur') arreter(e.erreur || 'L’analyse s’est arrêtée.');
    const avant = suiv.disabled;
    maj();
    if (avant && !suiv.disabled) suiv.classList.add('appel');
  }

  /* ------------------------------------------------------------------ les morceaux */
  function creerMorceaux(morceaux) {
    const gabarit = $('#tpl-morceau'), bilan = $('.e-bilan', ecrans);
    morceaux.forEach((m) => {
      const sec = gabarit.content.firstElementChild.cloneNode(true);
      sec.dataset.n = m.n;
      sec.setAttribute('aria-label', `Morceau ${m.n}`);
      $('.seg-no', sec).textContent = `Morceau ${m.n} sur ${morceaux.length}`;
      $('.seg-quand', sec).textContent = `· temps ${m.temps[0]} à ${m.temps[1]} · ${tc(m.debut)} à ${tc(m.debut + m.duree)}`;
      $('.compte', sec).replaceChildren(...m.battements.map((_, k) => el('li', null, k + 1)));
      $('.squelette', sec).setAttribute('viewBox', `0 0 ${S.e.video.largeur} ${S.e.video.hauteur}`);
      ecrans.insertBefore(sec, bilan);
      brancher(sec);
      const li = el('li'), tic = el('button', 'tic');
      tic.type = 'button'; tic._sec = sec; tic.disabled = true;
      tic.title = `Morceau ${m.n} · ${tc(m.debut)}`;
      tic.setAttribute('aria-label', tic.title);
      tic.append(el('i'));
      tic.addEventListener('click', () => aller(S.liste.indexOf(sec)));
      li.append(tic); frise.append(li);
    });
    const li = el('li'), b = el('button', 'vers-bilan', 'Bilan');
    b.type = 'button'; b._sec = bilan; b.disabled = true;
    b.addEventListener('click', () => aller(S.liste.indexOf(bilan)));
    li.append(b); frise.append(li);
    refaireListe();
  }

  function brancher(sec) {
    const v = $('video', sec);
    $('.pp', sec).addEventListener('click', () => { if (S.gele || v.paused) lire(sec); else { v.pause(); $('.pp', sec).textContent = 'Lecture'; } });
    $('.reprendre', sec).addEventListener('click', () => lire(sec));
    const son = $('.son', sec);
    son.addEventListener('click', () => { v.muted = !v.muted; son.setAttribute('aria-pressed', v.muted ? 'false' : 'true'); });
  }

  function lire(sec) {
    degeler();
    const v = $('video', sec), p = v.play();
    if (p && p.catch) p.catch(() => { /* lecture refusée par le navigateur : le bouton Lecture reste là */ });
    $('.pp', sec).textContent = 'Pause';
  }

  function remplir(sec, m) {
    sec.dataset.pret = '1';
    sec._m = m;
    $('.seg-titre', sec).textContent = m.titre || 'Ce passage';
    const v = $('video', sec);
    v.poster = S.moteur.url(m.affiche);
    v.src = S.moteur.url(m.clip);
    v.preload = 'metadata';
    $('.son', sec).hidden = S.moteur.nom !== 'local' || !S.e.video.musique;
    const zone = $('.releves', sec);
    if (m.erreur || !m.releves.length) {
      zone.replaceChildren(el('p', 'seg-vide', m.erreur || 'Je n’ai rien relevé de net sur ce passage.'));
    } else {
      zone.replaceChildren(...m.releves.map((r, idx) => {
        const b = el('button', 'releve'); b.type = 'button';
        const corps = el('span', 'r-corps'), haut = el('span', 'r-haut');
        const etat = el('span', 'r-etat', ETATS[r.etat] || 'Relevé'); etat.dataset.etat = r.etat;
        haut.append(etat, el('span', 'r-crit', r.critere));
        corps.append(haut, el('b', null, r.titre), el('span', 'r-txt', r.texte));
        if (r.squelette) corps.append(el('span', 'r-voir', 'Voir le squelette sur l’image'));
        b.append(el('span', 'r-t', tc(m.debut + r.t)), corps);
        b.addEventListener('click', () => {
          if (r.squelette && r.image) { if (b.classList.contains('actif')) lire(sec); else geler(sec, m, r, idx, b); }
          else { degeler(); try { v.currentTime = r.t; } catch (e) { /* pas encore chargée */ } lire(sec); }
        });
        return b;
      }));
    }
    const tic = $$('button', frise).find((b) => b._sec === sec);
    if (tic) {
      tic.dataset.pret = '1';
      const etats = m.releves.map((r) => r.etat);
      tic.dataset.teinte = etats.includes('revoir') ? 'revoir' : etats.includes('bien') ? 'bien' : etats.includes('cache') || m.erreur ? 'cache' : '';
    }
  }

  function battre(sec, t) {
    const m = sec._m;
    if (!m) return;
    let k = 0;
    m.battements.forEach((b, i) => { if (t + 0.02 >= b) k = i; });
    $$('.compte li', sec).forEach((li, i) => li.classList.toggle('actif', i === k));
  }

  /* ------------------------------------------------------------------ l'arrêt sur image : squelette, points, mesures */
  function degeler() {
    if (!S.gele) return;
    const sec = S.gele.sec;
    S.gele = null;
    $$('.arret,.squelette,.pose-par,.scene-msg,.reprendre,.mesures', sec).forEach((x) => x.setAttribute('hidden', ''));
    $('.aide', sec).hidden = false;
    $$('.releve.actif', sec).forEach((x) => x.classList.remove('actif'));
  }

  function geler(sec, m, r, idx, bouton) {
    degeler();
    const v = $('video', sec), img = $('.arret', sec), svg = $('.squelette', sec);
    v.pause();
    const sq = copie(r.squelette);
    S.gele = { sec, m, r, idx, sq };
    bouton.classList.add('actif');
    img.src = S.moteur.url(r.image);
    img.hidden = false;
    svg.removeAttribute('hidden');
    $('.pose-par', sec).hidden = false;
    $('.pose-par', sec).textContent = r.corrige ? 'Squelette corrigé par toi' : 'Squelette placé par Claude';
    $('.reprendre', sec).hidden = false;
    $('.pp', sec).textContent = 'Lecture';
    $('.aide', sec).hidden = true;
    svg.replaceChildren();
    svg.dataset.etat = r.etat;
    const forts = new Set();
    (r.fort || []).forEach((f) => { forts.add(f[0]); forts.add(f[1]); });
    const annot = svgEl('g', { class: 'annot' });
    let n = 0;
    [['partenaire', 'sq-p'], ['toi', 'sq-a']].forEach(([qui, classe]) => {
      const pts = sq[qui];
      if (!pts) return;
      const g = svgEl('g', { class: classe });
      svg.append(g);
      // Des traits fins en pointillé entre les points ; le membre dont parle la remarque est en trait plein.
      const lignes = OS.map((o) => {
        const fort = qui === 'toi' && (r.fort || []).some((f) => f[0] === o[0] && f[1] === o[1]);
        const l = svgEl('line', { class: 'os' + (fort ? ' fort' : '') });
        l.style.setProperty('--n', n++);
        g.append(l);
        return l;
      });
      const tracer = () => OS.forEach((o, k) => {
        const a = pts[o[0]], b = pts[o[1]], l = lignes[k];
        l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]);
      });
      tracer();
      // Chaque point : un halo doux, puis un point net qu'on peut attraper.
      const halos = pts.map((p, k) => {
        const fort = qui === 'toi' && forts.has(k);
        const h = svgEl('circle', { class: 'halo' + (fort ? ' fort' : ''), r: fort ? 13 : 9, cx: p[0], cy: p[1] });
        h.style.setProperty('--n', k);
        g.append(h);
        return h;
      });
      const noms = qui === 'toi' ? 'toi' : 'ton partenaire';
      pts.forEach((p, k) => {
        const fort = qui === 'toi' && forts.has(k);
        const c = svgEl('circle', { class: 'pt' + (fort ? ' fort' : ''), r: fort ? 5 : 4, cx: p[0], cy: p[1], tabindex: '0', role: 'button' });
        c.setAttribute('aria-label', `${POINTS[k]}, ${noms}. Flèches pour déplacer ce point.`);
        c.style.setProperty('--n', k);
        const poser = (x, y) => {
          p[0] = Math.round(Math.max(0, Math.min(S.e.video.largeur, x)) * 10) / 10;
          p[1] = Math.round(Math.max(0, Math.min(S.e.video.hauteur, y)) * 10) / 10;
          c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]);
          halos[k].setAttribute('cx', p[0]); halos[k].setAttribute('cy', p[1]);
          tracer();
          annoter(annot, sq, r);
          ecrireMesures(sec, sq, r);
        };
        const valider = () => {
          r.squelette = copie(sq); r.corrige = true;
          $('.pose-par', sec).textContent = 'Squelette corrigé par toi';
          const msg = $('.scene-msg', sec), tour = S.tour;
          msg.hidden = false;
          msg.textContent = 'Point déplacé. Les mesures sont recalculées.';
          S.moteur.corriger(m.n, idx, sq)
            .then(() => { if (tour === S.tour && S.moteur.nom === 'local') msg.textContent = 'Point enregistré. Les mesures sont recalculées.'; })
            .catch(() => { if (tour === S.tour) msg.textContent = 'Point déplacé, mais pas enregistré : le moteur ne répond pas.'; });
        };
        c.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          c.setPointerCapture(ev.pointerId);
          c.classList.add('pris');
          const bouge = (e) => {
            const mat = svg.getScreenCTM();
            if (!mat) return;
            const inv = mat.inverse();
            poser(e.clientX * inv.a + e.clientY * inv.c + inv.e, e.clientX * inv.b + e.clientY * inv.d + inv.f);
          };
          const fin = () => {
            c.classList.remove('pris');
            c.removeEventListener('pointermove', bouge); c.removeEventListener('pointerup', fin); c.removeEventListener('pointercancel', fin);
            valider();
          };
          c.addEventListener('pointermove', bouge); c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
        });
        let attente = 0;
        c.addEventListener('keydown', (ev) => {
          const pas = ev.shiftKey ? 10 : 2;
          const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[ev.key];
          if (!d) return;
          ev.preventDefault(); ev.stopPropagation();
          poser(p[0] + d[0], p[1] + d[1]);
          clearTimeout(attente);
          attente = setTimeout(valider, 700);
        });
        g.append(c);
      });
    });
    svg.append(annot);
    annoter(annot, sq, r);
    ecrireMesures(sec, sq, r);
    battre(sec, r.t);
  }

  // Des étiquettes posées sur l'image, pour la partie du corps dont parle la remarque : l'angle du coude,
  // l'écart des pieds, l'inclinaison du buste. Elles suivent les points quand on les déplace.
  function svgEl(nom, attrs) {
    const e = document.createElementNS(NS, nom);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    return e;
  }
  function etiquette(g, x, y, texte) {
    const L = S.e.video.largeur, H = S.e.video.hauteur, w = 14 + texte.length * 7.4, h = 20;
    x = Math.max(w / 2 + 4, Math.min(L - w / 2 - 4, x));
    y = Math.max(h / 2 + 4, Math.min(H - h / 2 - 4, y));
    const t = svgEl('text', { x, y: y + 4.3, 'text-anchor': 'middle' });
    t.textContent = texte;
    g.append(svgEl('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 10 }), t);
  }
  function annoter(g, sq, r) {
    g.replaceChildren();
    const t = sq.toi, vise = (a, b) => (r.fort || []).some((f) => f[0] === a && f[1] === b);
    const coude = (ep, co, ma) => {
      const v = angle(t[ep], t[co], t[ma]);
      if (v == null) return;
      const c = t[co], rayon = 15;
      const dir = (p) => { const d = dist(p, c) || 1; return [(p[0] - c[0]) / d, (p[1] - c[1]) / d]; };
      const u = dir(t[ep]), w = dir(t[ma]), sens = u[0] * w[1] - u[1] * w[0] > 0 ? 1 : 0;
      g.append(svgEl('path', { d: `M${(c[0] + rayon * u[0]).toFixed(1)} ${(c[1] + rayon * u[1]).toFixed(1)} A${rayon} ${rayon} 0 0 ${sens} ${(c[0] + rayon * w[0]).toFixed(1)} ${(c[1] + rayon * w[1]).toFixed(1)}` }));
      const cote = c[1] > 70 ? -1 : 1;   // l'étiquette passe sous le coude si le haut de l'image manque de place
      g.append(svgEl('line', { x1: c[0], y1: c[1] + cote * (rayon + 3), x2: c[0], y2: c[1] + cote * 30 }));
      etiquette(g, c[0], c[1] + cote * 41, Math.round(v) + '°');
    };
    if (vise(1, 3)) coude(1, 3, 5);
    if (vise(2, 4)) coude(2, 4, 6);
    const epaules = milieu(t[1], t[2]), bassin = milieu(t[7], t[8]), buste = dist(epaules, bassin);
    if (buste && (vise(7, 9) || vise(8, 10))) {
      g.append(svgEl('line', { class: 'cote', x1: t[11][0], y1: t[11][1] + 9, x2: t[12][0], y2: t[12][1] + 9 }));
      const m = milieu(t[11], t[12]);
      etiquette(g, m[0], m[1] + 27, fr(dist(t[11], t[12]) / buste) + ' buste');
    }
    if (buste && (vise(1, 7) || vise(2, 8))) {
      g.append(svgEl('line', { class: 'cote', x1: bassin[0], y1: bassin[1], x2: bassin[0], y2: epaules[1] }));
      const penche = Math.abs(Math.atan2(epaules[0] - bassin[0], bassin[1] - epaules[1]) * 180 / Math.PI);
      etiquette(g, epaules[0], Math.min(t[0][1], epaules[1]) - 30, 'buste ' + Math.round(penche) + '°');
    }
  }

  // Des mesures simples, tirées du squelette. Ce sont des chiffres, pas des jugements : aucun seuil n'est appliqué.
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const milieu = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const angle = (a, b, c) => {
    const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]], n = Math.hypot(u[0], u[1]) * Math.hypot(w[0], w[1]);
    return n ? Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / n))) * 180 / Math.PI : null;
  };
  function mesurer(sq, fort) {
    const t = sq.toi, epaules = milieu(t[1], t[2]), bassin = milieu(t[7], t[8]), buste = dist(epaules, bassin);
    if (!buste) return [];
    const vise = (a, b) => (fort || []).some((f) => f[0] === a && f[1] === b);
    const liste = [
      { nom: 'Coude gauche', v: angle(t[1], t[3], t[5]), u: '°', n: 0, fort: vise(1, 3) },
      { nom: 'Coude droit', v: angle(t[2], t[4], t[6]), u: '°', n: 0, fort: vise(2, 4) },
      { nom: 'Écart des pieds', v: dist(t[11], t[12]) / buste, u: ' buste', n: 1, fort: vise(7, 9) },
      { nom: 'Buste penché', v: Math.abs(Math.atan2(epaules[0] - bassin[0], bassin[1] - epaules[1]) * 180 / Math.PI), u: '°', n: 0, fort: vise(1, 7) },
    ];
    if (sq.partenaire) liste.push({ nom: 'Écart du couple', v: dist(bassin, milieu(sq.partenaire[7], sq.partenaire[8])) / buste, u: ' buste', n: 1, fort: false });
    return liste.filter((x) => x.v != null && isFinite(x.v));
  }
  function ecrireMesures(sec, sq, r) {
    const zone = $('.mesures', sec), liste = mesurer(sq, r.fort);
    zone.replaceChildren(...liste.map((x) => {
      const d = el('div'), dd = el('dd', x.fort ? 'alerte' : null, fr(x.v, x.n) + x.u);
      d.append(el('dt', null, x.nom), dd);
      return d;
    }), el('small', null, 'Mesuré sur le squelette, vu depuis la caméra. « 1 buste » = la hauteur de ton buste. Gauche et droite sont ceux de l’image.'));
    zone.hidden = !liste.length;
  }

  /* ------------------------------------------------------------------ le bilan */
  function ecrireBilan(e) {
    const b = e.bilan, niveau = (e.fiche && e.fiche.niveau) || S.fiche.niveau;
    $('#bi-sur').textContent = `Bilan · jugé comme un ${niveau}`;
    $('#bi-globale').textContent = fr(b.globale);
    $('#bi-resume').textContent = b.resume;
    $('#bi-notes').replaceChildren(...b.notes.map((n, k) => {
      const li = el('li'), barre = el('span', 'n-barre'), trait = el('i');
      trait.style.setProperty('--v', n.note / 10); trait.style.setProperty('--k', k);
      barre.append(trait);
      const sur = el('span', 'n-sur', n.surete); sur.dataset.s = n.surete;
      li.title = n.phrase || '';
      li.append(el('span', null, n.critere), barre, el('b', null, fr(n.note).replace(',0', '')), el('small', null, n.poids + ' %'), sur);
      return li;
    }));
    $('#bi-priorites').replaceChildren(...b.priorites.map((p) => {
      const li = el('li');
      li.append(el('b', null, p.titre), el('span', null, p.quoi));
      if (p.exercice) li.append(el('span', 'p-exo', p.exercice));
      const voir = (p.morceaux || []).map((n) => $(`.e-seg[data-n="${n}"]`, ecrans)).filter(Boolean);
      if (voir.length) {
        const ligne = el('div', 'p-voir');
        ligne.append(el('span', null, 'À revoir :'));
        voir.forEach((sec) => {
          const bouton = el('button', null, 'Morceau ' + sec.dataset.n); bouton.type = 'button';
          bouton.addEventListener('click', () => aller(S.liste.indexOf(sec)));
          ligne.append(bouton);
        });
        li.append(ligne);
      }
      return li;
    }));
  }

  /* ------------------------------------------------------------------ le coach : une question sur sa danse */
  const coach = $('#coach'), coachFil = $('#coach-fil'), coachChamp = $('#coach-champ'), coachBouton = $('#coach-bouton');
  function ouvrirCoach() {
    coach.hidden = false;
    requestAnimationFrame(() => coach.classList.add('ouvert'));
    coachBouton.setAttribute('aria-expanded', 'true');
    coachChamp.focus({ preventScroll: true });
  }
  function fermerCoach() {
    coach.classList.remove('ouvert');
    coach.hidden = true;
    coachBouton.setAttribute('aria-expanded', 'false');
  }
  function bulle(classe, texte) {
    const b = el('div', 'bulle ' + classe);
    b.append(el('p', null, texte));
    coachFil.append(b);
    coachFil.scrollTop = coachFil.scrollHeight;
    return b;
  }
  async function demanderAuCoach(question) {
    question = question.trim();
    if (!question || S.coachOccupe || !S.moteur) return;
    S.coachOccupe = true;
    const tour = S.tour, historique = S.coach.slice(-6);
    const sec = S.liste[S.i], morceau = sec && sec.dataset.type === 'morceau' ? +sec.dataset.n : null;
    bulle('moi', question);
    const attente = bulle('attente', 'Je relis ton rapport');
    coachChamp.value = '';
    $('#coach-envoyer').disabled = true;
    try {
      const rep = await S.moteur.demander(question, historique, morceau);
      if (tour !== S.tour) return;
      attente.remove();
      const b = bulle('reponse', rep.reponse);
      const liens = (rep.morceaux || []).map((no) => $(`.e-seg[data-n="${no}"][data-pret="1"]`, ecrans)).filter(Boolean);
      if (liens.length) {
        const ligne = el('div', 'bulle-liens');
        liens.forEach((cible) => {
          const bouton = el('button', null, 'Voir le morceau ' + cible.dataset.n);
          bouton.type = 'button';
          bouton.addEventListener('click', () => aller(S.liste.indexOf(cible)));
          ligne.append(bouton);
        });
        b.append(ligne);
      }
      S.coach.push({ qui: 'toi', texte: question }, { qui: 'coach', texte: rep.reponse });
      coachFil.scrollTop = coachFil.scrollHeight;
    } catch (err) {
      if (tour !== S.tour) return;
      attente.remove();
      bulle('erreur', err.message);
    } finally {
      S.coachOccupe = false;
      $('#coach-envoyer').disabled = false;
    }
  }
  coachBouton.addEventListener('click', () => (coach.hidden ? ouvrirCoach() : fermerCoach()));
  $('#coach-fermer').addEventListener('click', () => { fermerCoach(); coachBouton.focus(); });
  $('#coach-form').addEventListener('submit', (ev) => { ev.preventDefault(); demanderAuCoach(coachChamp.value); });
  $$('.coach-pistes button').forEach((b) => b.addEventListener('click', () => demanderAuCoach(b.textContent)));
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !coach.hidden) { fermerCoach(); coachBouton.focus(); } });

  /* ------------------------------------------------------------------ navigation */
  prec.addEventListener('click', () => aller(voisin(-1)));
  suiv.addEventListener('click', () => aller(voisin(1)));
  $$('.onglet').forEach((o) => o.addEventListener('click', () => {
    const v = o.dataset.vers;
    if (v === 'accueil') return aller(0);
    if (v === 'bilan') return aller(S.liste.findIndex((s) => s.dataset.type === 'bilan'));
    aller(S.liste[S.i].dataset.type === 'morceau' ? S.i : premierMorceau());
  }));
  document.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    if (ev.key === 'ArrowRight') { aller(voisin(1)); ev.preventDefault(); }
    if (ev.key === 'ArrowLeft') { aller(voisin(-1)); ev.preventDefault(); }
  });

  /* ------------------------------------------------------------------ la boucle : la barre et le compte des temps */
  function boucle(now) {
    const phase = S.e && S.e.phase;
    if (S.t0 && (phase === 'analyse' || phase === 'fini')) {
      let p = S.p;
      if (phase === 'fini') p += (1 - p) * 0.08;
      else {
        // Vite au début, lentement à la fin. La vraie avancée du moteur tire la barre si elle est devant.
        const x = Math.min(1, (now - S.t0) / 1000 / S.est);
        p = Math.max(p, 0.94 * (1 - Math.pow(1 - x, 3.2)), (S.e.progres || 0) * 0.97);
      }
      if (p > 0.9995) p = 1;
      if (p !== S.p) {
        S.p = p;
        app.style.setProperty('--p', p.toFixed(4));
        const pc = Math.min(100, Math.floor(p * 100));
        $('#pct').textContent = pc;
        $('#avance-pct').textContent = pc + ' %';
      }
    }
    const sec = S.liste[S.i];
    if (sec && sec.dataset.type === 'morceau' && !S.gele) battre(sec, $('video', sec).currentTime);
    requestAnimationFrame(boucle);
  }

  /* ------------------------------------------------------------------ démarrage : chercher le moteur */
  function textesDuDepot() {
    const badge = $('#moteur');
    if (S.local) {
      badge.dataset.etat = 'local'; badge.textContent = 'Moteur branché';
      $('#depot-titre').textContent = 'Dépose ta vidéo ici';
      $('#depot-sous').textContent = 'ou clique pour choisir un fichier';
      $('#voir-exemple').hidden = false;
    } else {
      badge.dataset.etat = 'demo'; badge.textContent = 'Démonstration';
      $('#depot-titre').textContent = 'Voir une danse d’exemple';
      $('#depot-sous').textContent = 'Le moteur d’analyse n’est pas branché sur cette page';
      $('#voir-exemple').hidden = true;
    }
    $('#brancher').hidden = !!S.local;
  }

  // Ouverte sur ce PC (http://127.0.0.1 ou localhost), la page cherche le moteur à sa propre adresse.
  // Publiée en ligne, elle ne touche au PC du visiteur que s'il le demande : aucun appel vers 127.0.0.1 sans un clic.
  const OUVERTE_SUR_CE_PC = location.protocol === 'http:' && /^(127\.0\.0\.1|localhost)$/.test(location.hostname);

  async function repond(base) {
    const controle = new AbortController(), delai = setTimeout(() => controle.abort(), 4000);
    try {
      const d = await (await fetch(base + '/api/sante', { signal: controle.signal })).json();
      return !!(d && d.ok);
    } catch (e) {
      return false;
    } finally {
      clearTimeout(delai);
    }
  }

  async function chercherMoteur(demande) {
    const bases = OUVERTE_SUR_CE_PC ? [''] : [];
    if (demande && !bases.includes(MOTEUR_LOCAL) && location.origin !== MOTEUR_LOCAL) bases.push(MOTEUR_LOCAL);
    for (const base of bases) {
      if (await repond(base)) { S.local = moteurLocal(base); break; }
    }
    textesDuDepot();
    if (demande && !S.local) refus('Je ne trouve pas le moteur sur ce PC. Lance-le, puis réessaie.', true);
  }
  $('#brancher').addEventListener('click', () => { depotMsg.hidden = true; chercherMoteur(true); });

  if (new URLSearchParams(location.search).has('fige')) document.documentElement.classList.add('fige');
  refaireListe();
  maj();
  requestAnimationFrame(boucle);
  chercherMoteur();
})();
