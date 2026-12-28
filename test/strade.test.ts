import { describe, expect, test } from 'vitest';
import { percorso, CITTA, TRATTI } from '../src/strade.js';
import { km } from '../src/geo.js';

describe('rete stradale di esempio', () => {
  test('ogni città si raggiunge da ogni altra', () => {
    for (const c of CITTA) if (c.id !== 'mil') expect(percorso('mil', c.id), c.nome).not.toBeNull();
  });
  test('i tratti usano città che esistono', () => {
    const id = new Set(CITTA.map((c) => c.id));
    for (const [a, b] of TRATTI) expect(id.has(a) && id.has(b), `${a}-${b}`).toBe(true);
  });
  test('si passa dal Brennero fra Monaco e Verona', () => {
    const p = percorso('mon', 'ver')!;
    expect(p.citta).toEqual(['mon', 'inn', 'bre', 'ver']);
  });
  test('la strada è più lunga della linea d’aria, ma non il doppio', () => {
    const p = percorso('rot', 'ver')!;
    const aria = km(p.punti[0]!, p.punti.at(-1)!);
    expect(p.km).toBeGreaterThan(aria);
    expect(p.km).toBeLessThan(aria * 1.6);
  });
  test('andata e ritorno sono lunghi uguali; partenza uguale ad arrivo non è un viaggio', () => {
    expect(percorso('lis', 'sof')!.km).toBeCloseTo(percorso('sof', 'lis')!.km, 6);
    expect(percorso('mil', 'mil')).toBeNull();
  });
});
