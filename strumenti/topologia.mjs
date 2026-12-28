// Lettura dei file di Natural Earth (come soli dati) e semplificazione che
// lascia combacianti i confini: si semplificano gli archi, non i poligoni.

/** Poligoni di un file .shp: per ogni record, una lista di anelli [lon, lat]. */
export function leggiForme(b) {
  if (b.length < 100 || b.readUInt32BE(0) !== 9994) throw new Error('non è un file .shp');
  const forme = [];
  for (let o = 100; o + 8 <= b.length;) {
    const lungo = b.readUInt32BE(o + 4) * 2;
    const c = o + 8;
    const anelli = [];
    if (b.readUInt32LE(c) === 5) {
      const parti = b.readUInt32LE(c + 36);
      const punti = b.readUInt32LE(c + 40);
      const inizio = c + 44 + parti * 4;
      for (let p = 0; p < parti; p++) {
        const da = b.readUInt32LE(c + 44 + p * 4);
        const a = p + 1 < parti ? b.readUInt32LE(c + 48 + p * 4) : punti;
        anelli.push(Array.from({ length: a - da }, (_, i) => [b.readDoubleLE(inizio + (da + i) * 16), b.readDoubleLE(inizio + (da + i) * 16 + 8)]));
      }
    }
    forme.push(anelli);
    o = c + lungo;
  }
  return forme;
}

/** Una colonna di un file .dbf, nello stesso ordine delle forme. */
export function leggiColonna(b, nome) {
  const quanti = b.readUInt32LE(4);
  const testa = b.readUInt16LE(8);
  const riga = b.readUInt16LE(10);
  let posto = 1;
  for (let o = 32; o < testa && b[o] !== 0x0d; o += 32) {
    const campo = b.toString('latin1', o, o + 11).replace(/\0.*$/s, '');
    const largo = b[o + 16];
    if (campo === nome) {
      return Array.from({ length: quanti }, (_, i) => b.toString('utf8', testa + i * riga + posto, testa + i * riga + posto + largo).replace(/\0/g, "").trim());
    }
    posto += largo;
  }
  throw new Error(`colonna assente: ${nome}`);
}

/** Sutherland-Hodgman contro [xmin, ymin, xmax, ymax]. */
export function ritaglia(anelloChiuso, [x0, y0, x1, y1]) {
  let punti = anelloChiuso.slice(0, -1);
  for (const [asse, limite, verso] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const dentro = (p) => (p[asse] - limite) * verso >= 0;
    const taglio = (a, b) => {
      // sempre nello stesso verso: due paesi vicini ottengono lo stesso punto
      const [p, q] = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? [a, b] : [b, a];
      const t = (limite - p[asse]) / (q[asse] - p[asse]);
      const altro = 1 - asse;
      const r = [0, 0];
      r[asse] = limite;
      r[altro] = Math.round((p[altro] + t * (q[altro] - p[altro])) * 1e6) / 1e6;
      return r;
    };
    const fuori = [];
    punti.forEach((b, i) => {
      const a = punti[(i + punti.length - 1) % punti.length];
      if (dentro(b)) {
        if (!dentro(a)) fuori.push(taglio(a, b));
        fuori.push(b);
      } else if (dentro(a)) fuori.push(taglio(a, b));
    });
    punti = fuori;
    if (!punti.length) return [];
  }
  return [...punti, punti[0]];
}

const chiave = (p) => `${p[0]},${p[1]}`;

/**
 * Da [{id, anelli}] a { archi, usi, anelli }. Un anello è una lista di indici
 * d'arco; l'indice negativo (~i) vuol dire «al contrario».
 */
export function costruisci(paesi) {
  const tutti = paesi.flatMap((p) => p.anelli.map((a) => ({ id: p.id, punti: a.slice(0, -1) })));
  // Un punto è un bivio se in anelli diversi ha vicini diversi.
  const vicini = new Map();
  const bivi = new Set();
  for (const { punti } of tutti) {
    punti.forEach((p, i) => {
      const coppia = [chiave(punti.at(i - 1)), chiave(punti[(i + 1) % punti.length])].sort().join('|');
      const gia = vicini.get(chiave(p));
      if (gia === undefined) vicini.set(chiave(p), coppia);
      else if (gia !== coppia) bivi.add(chiave(p));
    });
  }
  const archi = [];
  const usi = [];
  const indice = new Map();
  const aggiungi = (arco, id) => {
    const avanti = arco.map(chiave).join(';');
    const indietro = arco.map(chiave).reverse().join(';');
    let i = indice.get(avanti);
    let verso = 1;
    if (i === undefined && indice.has(indietro)) {
      i = indice.get(indietro);
      verso = -1;
    }
    if (i === undefined) {
      i = archi.push(arco) - 1;
      usi.push([]);
      indice.set(avanti, i);
    }
    usi[i].push(id);
    return verso === 1 ? i : ~i;
  };
  const anelli = tutti.map(({ id, punti }) => {
    let primo = punti.findIndex((p) => bivi.has(chiave(p)));
    if (primo < 0) {
      // anello isolato: si parte dal punto «più piccolo», così due copie coincidono
      primo = punti.reduce((m, p, i) => (p[0] < punti[m][0] || (p[0] === punti[m][0] && p[1] < punti[m][1]) ? i : m), 0);
    }
    const giro = [...punti.slice(primo), ...punti.slice(0, primo), punti[primo]];
    const usati = [];
    let da = 0;
    for (let i = 1; i < giro.length; i++) {
      if (i === giro.length - 1 || bivi.has(chiave(giro[i]))) {
        usati.push(aggiungi(giro.slice(da, i + 1), id));
        da = i;
      }
    }
    return { id, archi: usati };
  });
  return { archi, usi, anelli };
}

export const anello = (archi, usati) =>
  usati.flatMap((i, k) => {
    const a = i < 0 ? [...archi[~i]].reverse() : archi[i];
    return k ? a.slice(1) : a;
  });

const distanza = (p, a, b) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = dx || dy ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

function douglas(punti, tolleranza) {
  if (punti.length < 3) return punti;
  let lontano = 0;
  let massimo = 0;
  for (let i = 1; i < punti.length - 1; i++) {
    const d = distanza(punti[i], punti[0], punti.at(-1));
    if (d > massimo) [massimo, lontano] = [d, i];
  }
  if (massimo <= tolleranza) return [punti[0], punti.at(-1)];
  return [...douglas(punti.slice(0, lontano + 1), tolleranza).slice(0, -1), ...douglas(punti.slice(lontano), tolleranza)];
}

/** Douglas-Peucker con gli estremi fissi; un arco chiuso si spezza in tre. */
export function semplifica(arco, tolleranza) {
  if (arco.length < 4 || chiave(arco[0]) !== chiave(arco.at(-1))) return douglas(arco, tolleranza);
  const n = arco.length - 1;
  const tagli = [0, Math.round(n / 3), Math.round((2 * n) / 3), n];
  return tagli.slice(1).flatMap((a, k) => {
    const pezzo = douglas(arco.slice(tagli[k], a + 1), tolleranza);
    return k ? pezzo.slice(1) : pezzo;
  });
}
