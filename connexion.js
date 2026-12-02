/* Huit temps : la connexion par code. Aucun texte reçu du serveur n'est posé comme du HTML. */
(() => {
  'use strict';
  const $ = (i) => document.getElementById(i);
  const fMail = $('f-mail'), fCode = $('f-code'), message = $('message');
  const dire = (t) => { message.textContent = t; };
  const poster = async (chemin, corps) => {
    let r;
    try {
      r = await fetch(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    } catch (e) { throw new Error('Je n’arrive pas à joindre Huit temps. Réessaie dans un instant.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erreur || 'Demande refusée.');
    return d;
  };
  // Sur la vitrine publique (GitHub Pages), il n'y a pas de serveur : on le dit au lieu d'essayer.
  const vitrine = !!document.querySelector('meta[name="huit-temps-mode"][content="vitrine"]');
  const pendant = async (form, faire) => {
    if (vitrine) return dire('Les inscriptions ne sont pas encore ouvertes sur cette version du site.');
    const b = form.querySelector('.plein');
    b.disabled = true;
    try { await faire(); } catch (e) { dire(e.message); } finally { b.disabled = false; }
  };

  fMail.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!$('mail').checkValidity()) return dire('Écris un mail complet, par exemple prenom@exemple.fr.');
    pendant(fMail, async () => {
      const d = await poster('/api/compte/code', { mail: $('mail').value });
      fMail.hidden = true;
      fCode.hidden = false;
      $('code').value = '';
      $('code').focus();
      dire(d.message);
    });
  });
  fCode.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const code = $('code').value.trim();
    if (!/^\d{8}$/.test(code)) return dire('Le code a 8 chiffres.');
    pendant(fCode, async () => {
      await poster('/api/compte/entrer', { mail: $('mail').value, code });
      location.href = '/';
    });
  });
  $('retour').addEventListener('click', () => { fCode.hidden = true; fMail.hidden = false; $('mail').focus(); dire(''); });

  // Le lien d'invitation : le secret est après le #, il n'est donc jamais écrit dans un journal de serveur.
  // Rien ne part avant le clic : un robot qui prévisualise le lien ne peut pas l'user.
  const jeton = location.pathname === '/invitation' ? location.hash.slice(1) : '';
  if (jeton) {
    history.replaceState(null, '', '/invitation');
    $('f-mail').hidden = true;
    $('f-invite').hidden = false;
    $('f-invite').addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!$('majeur').checked) return dire('L’essai est réservé aux personnes de 18 ans et plus.');
      pendant($('f-invite'), async () => { await poster('/api/compte/inviter', { jeton }); location.href = '/'; });
    });
  }

  if (new URLSearchParams(location.search).get('refus') === 'google') dire('Google n’a pas ouvert de compte connu ici. Essaie avec ton code.');
  if (!vitrine) fetch('/api/compte/moyens').then((r) => r.json()).then((d) => { $('google').hidden = !d.google; }).catch(() => {});
})();
