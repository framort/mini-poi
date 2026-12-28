import { describe, expect, test } from 'vitest';
import { proietta, inverso } from '../src/proiezione.js';
import { km, distanzaDallaTratta, puntoA, lunghezze } from '../src/geo.js';

describe('proiezione', () => {
  test('il centro è l’origine, il nord sta in alto', () => {
    expect(proietta([10, 49]).map((v) => Math.round(v))).toEqual([0, 0]);
    expect(proietta([10, 60])[1]).toBeLessThan(0);
    expect(proietta([20, 49])[0]).toBeGreaterThan(0);
  });
  test('andata e ritorno', () => {
    for (const p of [[-9.1, 38.7], [28, 44.4], [10, 60]] as [number, number][]) {
      const [lon, lat] = inverso(proietta(p));
      expect(lon).toBeCloseTo(p[0], 6);
      expect(lat).toBeCloseTo(p[1], 6);
    }
  });
});

describe('distanze', () => {
  test('un grado di latitudine vale circa 111 km', () => {
    expect(km([10, 45], [10, 46])).toBeGreaterThan(110);
    expect(km([10, 45], [10, 46])).toBeLessThan(112);
  });
  const tratta: [number, number][] = [[10, 45], [10, 46], [11, 46]];
  test('distanza dalla tratta e chilometro a cui ci si trova', () => {
    const d = distanzaDallaTratta([10.1, 45.5], tratta);
    expect(d.scarto).toBeGreaterThan(7);
    expect(d.scarto).toBeLessThan(9);
    expect(d.lungo).toBeGreaterThan(54);
    expect(d.lungo).toBeLessThan(57);
  });
  test('oltre gli estremi conta la distanza dall’estremo', () => {
    const d = distanzaDallaTratta([10, 44], tratta);
    expect(d.lungo).toBe(0);
    expect(d.scarto).toBeCloseTo(km([10, 44], [10, 45]), 0);
  });
  test('punto al chilometro dato', () => {
    const tot = lunghezze(tratta).at(-1)!;
    expect(puntoA(tratta, 0)).toEqual([10, 45]);
    expect(puntoA(tratta, tot + 50)).toEqual([11, 46]);
    const meta = puntoA(tratta, km([10, 45], [10, 46]) / 2);
    expect(meta[1]).toBeCloseTo(45.5, 3);
  });
});
