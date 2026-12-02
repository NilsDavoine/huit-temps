/* Huit temps, page des prix : le volet qui monte du bas quand on choisit une offre.
   Il montre l'offre, celle au-dessus, le barème en crédits et le récapitulatif. Le paiement passe par la connexion. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var O = { petit: { n: 'Petit pas', p: 12, c: 10000, d: '1,2 danse' }, grand: { n: 'Grand pas', p: 24, c: 22000, d: '2,6 danses' }, piste: { n: 'Toute la piste', p: 49, c: 48000, d: '5,6 danses' } };
  var SUITE = { petit: 'grand', grand: 'piste', piste: null }, cur = 'grand', haut = false, avant = null;
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var DANS = ['Un rapport sur les 6 critères des juges', 'Des remarques posées temps par temps', 'Jugé à ton niveau WSDC, de Newcomer à Advanced', 'Le coach répond à tes questions, en crédits', 'Le squelette lumineux dessiné sur ta vidéo', 'Ta vidéo n’est jamais publiée'];
  var COCHE = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.5l3 3 7-7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  [].forEach.call(document.querySelectorAll('.liste.dans'), function (ul) {
    DANS.forEach(function (t) { var li = document.createElement('li'); li.className = 'oui'; li.innerHTML = COCHE; li.appendChild(document.createTextNode(t)); ul.appendChild(li); });
  });
  function maj() {
    var o = O[cur], s = SUITE[cur], x = s && O[s], ch = haut && x ? x : o;
    $('v-titre').textContent = 'Ton offre : ' + o.n;
    $('b-nom').textContent = o.n; $('b-prix').textContent = o.p + ' € / mois';
    $('b-ligne').textContent = fmt(o.c) + ' crédits par mois : environ ' + o.d + ' de 2 minutes, ou ' + (o.c / 1000) + ' questions au coach.';
    $('o-haut').hidden = !x; $('rien').hidden = !!x;
    if (x) { $('h-nom').textContent = 'Passer à ' + x.n; $('h-prix').textContent = x.p + ' € / mois'; $('h-ligne').textContent = '+' + (x.p - o.p) + ' € par mois pour ' + fmt(x.c - o.c) + ' crédits de plus : environ ' + x.d + ' de 2 minutes au lieu de ' + o.d + '.'; }
    $('o-base').setAttribute('aria-pressed', String(!(haut && x))); $('o-haut').setAttribute('aria-pressed', String(!!(haut && x)));
    $('r-nom').textContent = ch.n; $('r-cr').textContent = fmt(ch.c); $('r-prix').textContent = ch.p + ',00 €';
  }
  function ouvrir(id, b) { cur = id; haut = false; avant = b; maj(); $('calque').hidden = false; document.body.style.overflow = 'hidden'; $('fermer').focus(); }
  function fermer() { $('calque').hidden = true; document.body.style.overflow = ''; if (avant) avant.focus(); }
  [].forEach.call(document.querySelectorAll('[data-o]'), function (b) { b.addEventListener('click', function () { ouvrir(b.getAttribute('data-o'), b); }); });
  $('o-base').addEventListener('click', function () { haut = false; maj(); });
  $('o-haut').addEventListener('click', function () { haut = true; maj(); });
  $('fermer').addEventListener('click', fermer);
  $('calque').addEventListener('click', function (e) { if (e.target === $('calque')) fermer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('calque').hidden) fermer(); });
})();
