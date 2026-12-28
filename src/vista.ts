// Conti di inquadratura (la mappa è in chilometri) e orari scritti per persone.

/** Centro in km e quanti km vale un pixel. */
export type Vista = { x: number; y: number; scala: number };
export const LIMITI = { vicino: 0.25, lontano: 9 };

const stretta = (s: number) => Math.min(LIMITI.lontano, Math.max(LIMITI.vicino, s));

export function adatta(punti: [number, number][], largo: number, alto: number, margine: number): Vista {
  const xs = punti.map((p) => p[0]);
  const ys = punti.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    scala: stretta(Math.max((x1 - x0) / Math.max(1, largo - 2 * margine), (y1 - y0) / Math.max(1, alto - 2 * margine))),
  };
}

export const mondo = (v: Vista, largo: number, alto: number, [px, py]: [number, number]): [number, number] => [
  v.x + (px - largo / 2) * v.scala,
  v.y + (py - alto / 2) * v.scala,
];

export const schermo = (v: Vista, largo: number, alto: number, [x, y]: [number, number]): [number, number] => [
  (x - v.x) / v.scala + largo / 2,
  (y - v.y) / v.scala + alto / 2,
];

/** `fattore` > 1 avvicina; il punto sotto il dito resta fermo. */
export function ingrandisci(v: Vista, largo: number, alto: number, fattore: number, dito: [number, number]): Vista {
  const fermo = mondo(v, largo, alto, dito);
  const scala = stretta(v.scala / fattore);
  return { scala, x: fermo[0] - (dito[0] - largo / 2) * scala, y: fermo[1] - (dito[1] - alto / 2) * scala };
}

const due = (n: number) => String(n).padStart(2, '0');
export const ora = (minuti: number) => `${due(Math.floor(minuti / 60) % 24)}:${due(minuti % 60)}`;

const GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
/** Il viaggio parte giovedì 26 novembre 2026. */
export function giorno(minuti: number): string {
  const d = new Date(Date.UTC(2026, 10, 26 + Math.floor(minuti / 1440)));
  return `${GIORNI[d.getUTCDay()]} ${d.getUTCDate()}`;
}

export function durata(minuti: number): string {
  if (minuti < 60) return `${minuti} min`;
  const resto = minuti % 60;
  return `${Math.floor(minuti / 60)} h${resto ? ` ${due(resto)}` : ''}`;
}
