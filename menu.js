/* Huit temps : le menu du téléphone, sur toutes les pages. Il se ferme sur Échap, sur un clic ailleurs et après un choix. */
(function () {
  'use strict';
  var m = document.querySelector('.menu');
  if (!m) return;
  var s = m.querySelector('summary');
  function nom() { s.setAttribute('aria-label', m.open ? 'Fermer le menu' : 'Ouvrir le menu'); }
  m.addEventListener('toggle', nom);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && m.open) { m.open = false; s.focus(); } });
  document.addEventListener('click', function (e) { if (m.open && !m.contains(e.target)) m.open = false; });
  [].forEach.call(m.querySelectorAll('a'), function (a) { a.addEventListener('click', function () { m.open = false; }); });
  nom();
})();
