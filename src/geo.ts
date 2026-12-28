// Distanze sulla Terra e posizione rispetto a una tratta. Punti come [lon, lat].
import type { Punto } from './proiezione.js';

const rad = (g: number) => (g * Math.PI) / 180;

export function km(a: Punto, b: Punto): number {
  const h = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Chilometri progressivi a ogni vertice della tratta. */
export function lunghezze(tratta: Punto[]): number[] {
  const tot = [0];
  for (let i = 1; i < tratta.length; i++) tot.push(tot[i - 1]! + km(tratta[i - 1]!, tratta[i]!));
  return tot;
}

/** Quanto un punto è fuori strada (`scarto`) e a che chilometro della tratta (`lungo`). */
export function distanzaDallaTratta(p: Punto, tratta: Punto[]): { scarto: number; lungo: number } {
  const prog = lunghezze(tratta);
  let meglio = { scarto: km(p, tratta[0]!), lungo: 0 };
  for (let i = 1; i < tratta.length; i++) {
    const a = tratta[i - 1]!;
    const b = tratta[i]!;
    const k = Math.cos(rad((a[1] + b[1]) / 2)); // un grado di longitudine vale meno di uno di latitudine
    const dx = (b[0] - a[0]) * k;
    const dy = b[1] - a[1];
    const q = dx * dx + dy * dy;
    const f = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * k * dx + (p[1] - a[1]) * dy) / q)) : 0;
    const vicino: Punto = [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
    const scarto = km(p, vicino);
    if (scarto < meglio.scarto) meglio = { scarto, lungo: prog[i - 1]! + f * (prog[i]! - prog[i - 1]!) };
  }
  return meglio;
}

export function puntoA(tratta: Punto[], chilometro: number): Punto {
  const prog = lunghezze(tratta);
  if (chilometro <= 0) return tratta[0]!;
  const i = prog.findIndex((v) => v >= chilometro);
  if (i < 0) return tratta.at(-1)!;
  const a = tratta[i - 1]!;
  const b = tratta[i]!;
  const f = (chilometro - prog[i - 1]!) / (prog[i]! - prog[i - 1]!);
  return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
}
