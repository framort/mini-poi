// Applica il tema scelto prima che la pagina si disegni, per non lampeggiare.
try {
  const t = localStorage.getItem('mini-poi:tema');
  if (t === 'giorno' || t === 'notte') document.documentElement.dataset.tema = t;
} catch {}
