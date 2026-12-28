import { describe, expect, test } from 'vitest';
// @ts-expect-error modulo di servizio senza tipi
import { costruisci, semplifica, ritaglia, leggiForme, anello } from '../strumenti/topologia.mjs';

type P = [number, number];
// due paesi confinanti con un confine frastagliato in comune
const confine: P[] = [[10, 0], [10, 2], [11, 3], [10, 4], [10, 6], [10, 10]];
const ovest: P[] = [[0, 0], ...confine, [0, 10], [0, 0]];
const est: P[] = [[20, 0], [20, 10], ...[...confine].reverse(), [20, 0]];

describe('topologia: i vicini restano combacianti', () => {
  test('il confine comune diventa un arco solo, usato nei due versi', () => {
    const t = costruisci([{ id: 'A', anelli: [ovest] }, { id: 'B', anelli: [est] }]);
    const condivisi = t.archi.map((_: P[], i: number) => i).filter((i: number) => t.usi[i].length === 2);
    expect(condivisi).toHaveLength(1);
    expect([...t.usi[condivisi[0]]].sort()).toEqual(['A', 'B']);
  });
  test('dopo la semplificazione i due paesi hanno gli stessi punti sul confine', () => {
    const t = costruisci([{ id: 'A', anelli: [ovest] }, { id: 'B', anelli: [est] }]);
    const s = { ...t, archi: t.archi.map((a: P[]) => semplifica(a, 0.6)) };
    const [a, b] = s.anelli.map((r: { archi: number[] }) => anello(s.archi, r.archi)) as P[][];
    const sulConfine = (r: P[]) => new Set(r.filter(([x]) => x >= 10 && x <= 11).map(String));
    expect(sulConfine(a!)).toEqual(sulConfine(b!));
    expect(a!.length).toBeLessThan(ovest.length);
  });
  test('un’isola e il buco identico che la contiene sono lo stesso arco', () => {
    const q: P[] = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]];
    const girato: P[] = [[2, 2], [2, 1], [1, 1], [1, 2], [2, 2]];
    const t = costruisci([{ id: 'S', anelli: [q] }, { id: 'I', anelli: [girato] }]);
    expect(t.archi).toHaveLength(1);
  });
  test('semplifica tiene gli estremi e toglie i punti allineati', () => {
    expect(semplifica([[0, 0], [1, 0.01], [2, 0], [3, 0]], 0.5)).toEqual([[0, 0], [3, 0]]);
    expect(semplifica([[0, 0], [1, 2], [2, 0]], 0.5)).toHaveLength(3);
  });
  test('un anello chiuso non collassa', () => {
    const tondo: P[] = Array.from({ length: 41 }, (_, i) => [Math.round(100 * Math.cos(i / 40 * 2 * Math.PI)), Math.round(100 * Math.sin(i / 40 * 2 * Math.PI))]);
    expect(semplifica(tondo, 5).length).toBeGreaterThan(8);
  });
  test('ritaglio su un riquadro', () => {
    const r = ritaglia([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [5, 5, 20, 20]);
    expect(Math.min(...r.map((p: P) => p[0]))).toBe(5);
    expect(Math.min(...r.map((p: P) => p[1]))).toBe(5);
    expect(r[0]).toEqual(r.at(-1));
    expect(ritaglia([[0, 0], [1, 0], [1, 1], [0, 0]], [5, 5, 20, 20])).toEqual([]);
  });
  test('il lettore rifiuta un file che non è uno shapefile', () => {
    expect(() => leggiForme(Buffer.alloc(200))).toThrow();
  });
});

describe('file .dbf', () => {
  test('le colonne riempite di zeri si leggono pulite', async () => {
    // @ts-expect-error modulo di servizio senza tipi
    const { leggiColonna } = await import('../strumenti/topologia.mjs');
    const b = Buffer.alloc(32 + 32 + 1 + 6);
    b.writeUInt32LE(1, 4);
    b.writeUInt16LE(65, 8);
    b.writeUInt16LE(6, 10);
    b.write('SIGLA', 32);
    b[32 + 16] = 5;
    b[64] = 0x0d;
    b.write(' ITA', 65);
    expect(leggiColonna(b, 'SIGLA')).toEqual(['ITA']);
  });
});
