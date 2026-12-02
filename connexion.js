/* Huit temps : la connexion par code (2026-12-02). Aucun texte reçu du serveur n'est posé comme du HTML.
   Deux onglets : se connecter, créer un compte. Le même code par mail sert aux deux.
   Sur la vitrine publique (GitHub Pages), il n'y a pas de serveur : la page le dit d'entrée. */
(() => {
  'use strict';
  const $ = (i) => document.getElementById(i);
  const vitrine = !!document.querySelector('meta[name="huit-temps-mode"][content="vitrine"]');
  const fMail = $('f-mail'), fCode = $('f-code'), message = $('message');
  let creer = false, minuteur = 0;

  // un message d'erreur sous le champ concerné, ou sous le formulaire
  const erreur = (champ, texte) => {
    [['mail', 'err-mail'], ['code', 'err-code']].forEach(([c, e]) => { $(c).removeAttribute('aria-invalid'); $(e).hidden = true; });
    message.hidden = true; message.classList.remove('ok');
    if (!texte) return;
    if (champ) { $(champ).setAttribute('aria-invalid', 'true'); const e = $('err-' + champ); e.textContent = texte; e.hidden = false; $(champ).focus(); }
    else { message.textContent = texte; message.hidden = false; }
  };
  const bien = (texte) => { erreur(null, ''); message.textContent = texte; message.classList.add('ok'); message.hidden = false; };
  const poster = async (chemin, corps) => {
    if (vitrine) throw new Error('Les inscriptions ne sont pas encore ouvertes sur cette version du site.');
    let r;
    try {
      r = await fetch(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    } catch (e) { throw new Error('Je n’arrive pas à joindre Huit temps. Réessaie dans un instant.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erreur || 'Demande refusée.');
    return d;
  };
  // pendant l'envoi : le bouton dit « Envoi… » et ne se clique plus
  const pendant = async (form, faire) => {
    const b = form.querySelector('.accent'), avant = b.textContent;
    b.disabled = true; b.textContent = 'Envoi…';
    try { await faire(); } catch (e) { erreur(null, e.message); } finally { b.disabled = false; b.textContent = avant; }
  };

  const onglet = (c) => {
    creer = c;
    $('t-entrer').setAttribute('aria-selected', String(!c)); $('t-creer').setAttribute('aria-selected', String(c));
    $('titre').textContent = c ? 'Crée ton compte' : 'Bon retour sur la piste';
    $('sous').textContent = c ? 'Un passage de 8 temps et ton bilan offerts. Sans carte bancaire.' : 'Connecte-toi pour retrouver tes analyses.';
    $('b-mail').textContent = c ? 'Créer mon compte' : 'Recevoir mon code';
    $('c-age').hidden = !c; erreur(null, '');
  };
  $('t-entrer').addEventListener('click', () => onglet(false));
  $('t-creer').addEventListener('click', () => onglet(true));

  const compteARebours = () => {
    let s = 30; const b = $('renvoi'); b.disabled = true; clearInterval(minuteur);
    b.textContent = 'Renvoyer le code (30 s)';
    minuteur = setInterval(() => { s -= 1; b.textContent = s > 0 ? `Renvoyer le code (${s} s)` : 'Renvoyer le code'; if (s <= 0) { b.disabled = false; clearInterval(minuteur); } }, 1000);
  };
  const envoyerCode = async () => {
    const d = await poster('/api/compte/code', { mail: $('mail').value });
    $('a-mail').textContent = $('mail').value;
    $('etape-mail').hidden = true; $('onglets').hidden = true; fCode.hidden = false;
    $('titre').textContent = 'Vérifie ta boîte mail';
    $('sous').textContent = d.message || 'Si cette adresse a un compte, un code vient de partir.';
    $('code').value = ''; $('code').focus(); compteARebours();
  };

  fMail.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!$('mail').checkValidity() || !$('mail').value) return erreur('mail', 'Écris une adresse complète, par exemple prenom@exemple.fr.');
    if (creer && !$('majeur').checked) return erreur(null, 'Coche la case : Huit temps est réservé aux personnes de 18 ans et plus.');
    erreur(null, '');
    pendant(fMail, envoyerCode);
  });
  fCode.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const code = $('code').value.trim();
    if (!/^\d{8}$/.test(code)) return erreur('code', 'Le code a 8 chiffres.');
    erreur(null, '');
    pendant(fCode, async () => { await poster('/api/compte/entrer', { mail: $('mail').value, code }); location.href = '/'; });
  });
  $('renvoi').addEventListener('click', async () => {
    try { await poster('/api/compte/code', { mail: $('mail').value }); bien('Un nouveau code est parti.'); compteARebours(); } catch (e) { erreur(null, e.message); }
  });
  $('retour').addEventListener('click', () => {
    clearInterval(minuteur); fCode.hidden = true; $('etape-mail').hidden = false; $('onglets').hidden = false; onglet(creer); $('mail').focus();
  });

  // Le lien d'invitation : le secret est après le #, il n'est donc jamais écrit dans un journal de serveur.
  // Rien ne part avant le clic : un robot qui prévisualise le lien ne peut pas l'user.
  const jeton = location.pathname === '/invitation' ? location.hash.slice(1) : '';
  if (jeton) {
    history.replaceState(null, '', '/invitation');
    $('etape-mail').hidden = true; $('onglets').hidden = true; $('f-invite').hidden = false;
    $('titre').textContent = 'Entre dans l’essai'; $('sous').hidden = true;
    $('f-invite').addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!$('majeur-i').checked) return erreur(null, 'L’essai est réservé aux personnes de 18 ans et plus.');
      pendant($('f-invite'), async () => { await poster('/api/compte/inviter', { jeton }); location.href = '/'; });
    });
  } else if (location.hash === '#creer') onglet(true);

  if (new URLSearchParams(location.search).get('refus') === 'google') erreur(null, 'Google n’a pas ouvert de compte connu ici. Essaie avec ton code.');
  if (vitrine) {
    $('ferme').hidden = false;
    $('google').addEventListener('click', (e) => { e.preventDefault(); erreur(null, 'Les inscriptions ne sont pas encore ouvertes sur cette version du site.'); });
  } else {
    $('google').hidden = true; $('ou').hidden = true;
    fetch('/api/compte/moyens').then((r) => r.json()).then((d) => { $('google').hidden = !d.google; $('ou').hidden = !d.google; }).catch(() => {});
  }
})();
