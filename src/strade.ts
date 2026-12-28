// Una rete di strade SEMPLIFICATA, di esempio: città principali e i corridoi fra loro.
// Coordinate approssimate. Non serve a navigare.
import { km } from './geo.js';
import type { Punto } from './proiezione.js';

/** Le strade girano: la linea spezzata si allunga di questo fattore. */
export const CURVE = 1.15;

export type Citta = { id: string; nome: string; p: Punto; paese?: string };

const c = (id: string, nome: string, lon: number, lat: number): Citta => ({ id, nome, p: [lon, lat] });

export const CITTA: Citta[] = [
  c('lis', 'Lisbona', -9.14, 38.72), c('por', 'Porto', -8.61, 41.15), c('mad', 'Madrid', -3.70, 40.42),
  c('sev', 'Siviglia', -5.98, 37.39), c('val', 'Valencia', -0.38, 39.47), c('bar', 'Barcellona', 2.17, 41.39),
  c('zar', 'Saragozza', -0.88, 41.65), c('bil', 'Bilbao', -2.93, 43.26), c('bor', 'Bordeaux', -0.58, 44.84),
  c('tol', 'Tolosa', 1.44, 43.60), c('mtp', 'Montpellier', 3.88, 43.61), c('lio', 'Lione', 4.84, 45.76),
  c('par', 'Parigi', 2.35, 48.86), c('lil', 'Lilla', 3.06, 50.63), c('bru', 'Bruxelles', 4.35, 50.85),
  c('rot', 'Rotterdam', 4.48, 51.92), c('ams', 'Amsterdam', 4.90, 52.37), c('col', 'Colonia', 6.96, 50.94),
  c('fra', 'Francoforte', 8.68, 50.11), c('amb', 'Amburgo', 9.99, 53.55), c('cop', 'Copenaghen', 12.57, 55.68),
  c('ber', 'Berlino', 13.40, 52.52), c('nor', 'Norimberga', 11.08, 49.45), c('stu', 'Stoccarda', 9.18, 48.78),
  c('bas', 'Basilea', 7.59, 47.56), c('mon', 'Monaco', 11.58, 48.14), c('inn', 'Innsbruck', 11.39, 47.27),
  c('bre', 'Brennero', 11.51, 47.01), c('ver', 'Verona', 10.99, 45.44), c('mil', 'Milano', 9.19, 45.46),
  c('tor', 'Torino', 7.69, 45.07), c('bol', 'Bologna', 11.34, 44.49), c('rom', 'Roma', 12.50, 41.90),
  c('nap', 'Napoli', 14.27, 40.85), c('bri', 'Bari', 16.87, 41.12), c('vie', 'Vienna', 16.37, 48.21),
  c('pra', 'Praga', 14.44, 50.08), c('var', 'Varsavia', 21.01, 52.23), c('bud', 'Budapest', 19.04, 47.50),
  c('lub', 'Lubiana', 14.51, 46.06), c('zag', 'Zagabria', 15.98, 45.81), c('bel', 'Belgrado', 20.46, 44.82),
  c('sof', 'Sofia', 23.32, 42.70), c('buc', 'Bucarest', 26.10, 44.43),
];

/** [da, a, punti intermedi che seguono la forma della strada] */
export const TRATTI: [string, string, Punto[]?][] = [
  ['lis', 'por', [[-8.8, 39.75]]], ['lis', 'mad', [[-7.16, 38.88], [-5.5, 39.9]]], ['lis', 'sev', [[-7.9, 37.6]]],
  ['por', 'mad', [[-6.0, 41.0]]], ['sev', 'mad', [[-4.78, 37.88], [-3.4, 39.0]]], ['mad', 'val', [[-2.1, 39.9]]],
  ['mad', 'zar', [[-2.45, 41.1]]], ['mad', 'bil', [[-3.7, 42.34]]], ['val', 'bar', [[0.6, 40.7]]],
  ['zar', 'bar', [[0.62, 41.62]]], ['zar', 'bil', [[-1.65, 42.45]]], ['bil', 'bor', [[-1.47, 43.45]]],
  ['bor', 'par', [[0.34, 46.58], [1.9, 47.9]]], ['bor', 'tol'], ['tol', 'mtp', [[2.9, 43.2]]],
  ['bar', 'mtp', [[2.9, 42.6]]], ['mtp', 'lio', [[4.8, 44.0]]], ['mtp', 'mil', [[5.4, 43.5], [7.25, 43.72], [8.9, 44.45]]],
  ['lio', 'par', [[4.83, 47.0], [3.57, 47.8]]], ['lio', 'tor', [[5.9, 45.6], [6.66, 45.2]]], ['lio', 'bas', [[5.0, 47.25]]],
  ['par', 'lil'], ['lil', 'bru'], ['bru', 'rot', [[4.4, 51.22]]], ['rot', 'ams'], ['rot', 'col', [[5.9, 51.5]]],
  ['bru', 'col', [[5.6, 50.63]]], ['ams', 'amb', [[6.9, 52.3], [8.2, 53.0]]], ['col', 'fra'], ['col', 'amb', [[7.6, 51.96]]],
  ['amb', 'cop', [[9.5, 54.8], [10.4, 55.35]]], ['amb', 'ber'], ['fra', 'stu', [[8.6, 49.4]]], ['fra', 'nor', [[9.93, 49.79]]],
  ['fra', 'ber', [[9.7, 50.55], [12.0, 51.4]]], ['bas', 'fra', [[8.4, 49.0]]], ['bas', 'mil', [[8.3, 47.05], [8.57, 46.67], [8.95, 46.0]]],
  ['stu', 'mon', [[9.99, 48.4]]], ['nor', 'mon'], ['nor', 'pra', [[12.9, 49.6]]], ['ber', 'pra', [[13.74, 51.05]]],
  ['ber', 'var', [[16.93, 52.4]]], ['pra', 'vie', [[16.6, 49.2]]], ['pra', 'var', [[18.3, 49.83], [19.0, 50.3]]],
  ['mon', 'vie', [[13.04, 47.8], [14.3, 48.2]]], ['mon', 'inn'], ['inn', 'bre'], ['bre', 'ver', [[11.35, 46.5], [11.12, 46.07]]],
  ['tor', 'mil'], ['mil', 'ver'], ['mil', 'bol', [[9.7, 45.05], [10.63, 44.7]]], ['ver', 'bol'],
  ['bol', 'rom', [[11.25, 43.77], [12.1, 42.7]]], ['rom', 'nap'], ['nap', 'bri', [[15.0, 41.1], [15.55, 41.45]]],
  ['bol', 'bri', [[12.57, 44.06], [13.5, 43.6], [14.2, 42.46], [15.55, 41.45]]], ['ver', 'lub', [[12.24, 45.6], [13.65, 45.8]]],
  ['vie', 'lub', [[15.44, 47.07], [15.6, 46.55]]], ['lub', 'zag'], ['zag', 'bel', [[18.0, 45.16]]], ['vie', 'bud'],
  ['zag', 'bud', [[17.0, 46.45]]], ['var', 'bud', [[19.5, 50.1], [19.0, 49.0]]], ['bud', 'bel', [[20.1, 46.25]]],
  ['bel', 'sof', [[21.9, 43.32]]], ['bud', 'buc', [[21.3, 46.18], [24.15, 45.8]]], ['sof', 'buc', [[23.55, 43.99]]],
];

const trova = (id: string) => CITTA.find((x) => x.id === id)!;

const ARCHI = TRATTI.map(([a, b, via = []]) => {
  const punti: Punto[] = [trova(a).p, ...via, trova(b).p];
  const lungo = punti.slice(1).reduce((s, p, i) => s + km(punti[i]!, p), 0) * CURVE;
  return { a, b, punti, km: lungo };
});

export type Percorso = { citta: string[]; punti: Punto[]; km: number };

/** La strada più corta (Dijkstra). */
export function percorso(da: string, a: string): Percorso | null {
  if (da === a) return null;
  const dist = new Map<string, number>([[da, 0]]);
  const prima = new Map<string, { da: string; punti: Punto[] }>();
  const visti = new Set<string>();
  for (;;) {
    let qui: string | undefined;
    for (const [id, d] of dist) if (!visti.has(id) && (qui === undefined || d < dist.get(qui)!)) qui = id;
    if (qui === undefined) return null;
    if (qui === a) break;
    visti.add(qui);
    for (const e of ARCHI) {
      if (e.a !== qui && e.b !== qui) continue;
      const vicino = e.a === qui ? e.b : e.a;
      const d = dist.get(qui)! + e.km;
      if (d < (dist.get(vicino) ?? Infinity)) {
        dist.set(vicino, d);
        prima.set(vicino, { da: qui, punti: e.a === qui ? e.punti : [...e.punti].reverse() });
      }
    }
  }
  const citta = [a];
  let punti: Punto[] = [];
  for (let qui = a; qui !== da; ) {
    const passo = prima.get(qui)!;
    punti = [...passo.punti, ...punti.slice(1)];
    qui = passo.da;
    citta.unshift(qui);
  }
  return { citta, punti, km: dist.get(a)! };
}

/** Le tratte di esempio proposte dalla pagina: qui c'è sempre dove fermarsi. */
export const ESEMPI: [string, string][] = [['rot', 'ver'], ['ber', 'bri'], ['lis', 'mil']];
