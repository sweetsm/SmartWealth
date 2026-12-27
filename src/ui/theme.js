// Chargé avant l'affichage pour éviter un éclair clair en mode sombre.
(function () {
    var saved = null;
    try { saved = localStorage.getItem('sw2:theme'); } catch (e) { saved = null; }
    var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
