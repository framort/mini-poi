import { describe, expect, test } from 'vitest';
import { scegliLato, sovrappone, type Box } from '../src/etichette.js';

const area = { largo: 400, alto: 300 };
// una scritta di 80×16 intorno a un pallino in mezzo alla mappa
const scritta = { x: 200, y: 150, largo: 80, alto: 16, stacco: { x: 8, y: 7 } };
const aDestra: Box = [210, 140, 240, 160];
const aSinistra: Box = [160, 140, 190, 160];
const sotto: Box = [190, 160, 210, 180];
const sopra: Box = [190, 120, 210, 140];

describe('da che lato mettere una scritta', () => {
  test('se è libero, a destra del punto', () => {
    const p = scegliLato(scritta, [], area);
    expect(p).toMatchObject({ lato: 'destra', libero: true, box: [208, 142, 288, 158] });
  });

  test('con un segnaposto a destra passa dal lato libero', () => {
    expect(scegliLato(scritta, [aDestra], area).lato).toBe('sinistra');
    expect(scegliLato(scritta, [aDestra, aSinistra], area).lato).toBe('sotto');
    expect(scegliLato(scritta, [aDestra, aSinistra, sotto], area).lato).toBe('sopra');
  });

  test('non esce dalla mappa', () => {
    expect(scegliLato({ ...scritta, x: 380 }, [], area).lato).toBe('sinistra');
  });

  test('se tutto il giro è occupato si allontana finché trova posto', () => {
    const occupati = [aDestra, aSinistra, sotto, sopra];
    const p = scegliLato(scritta, occupati, area);
    expect(p.libero).toBe(true);
    expect(occupati.some((o) => sovrappone(o, p.box))).toBe(false);
  });

  test('con i quattro lati tagliati da due strisce prova anche di sbieco', () => {
    const croce: Box[] = [[0, 146, 400, 154], [196, 0, 204, 300]];
    const p = scegliLato(scritta, croce, area);
    expect(p.libero).toBe(true);
    expect(croce.some((o) => sovrappone(o, p.box))).toBe(false);
  });

  test('sopra e sotto, vicino al bordo, la scritta scorre dentro la mappa invece di andare lontano', () => {
    // punto a 20 px dal bordo sinistro, segnaposto a destra: sotto, appoggiata al bordo
    const p = scegliLato({ ...scritta, x: 20 }, [[30, 130, 60, 156]], area);
    expect(p).toMatchObject({ lato: 'sotto', libero: true });
    expect(p.box).toEqual([2, 157, 82, 173]);
  });

  test('se non c’è posto da nessuna parte sceglie dove copre meno, e lo dice', () => {
    const tutto: Box = [0, 0, 400, 300];
    const p = scegliLato(scritta, [tutto, aDestra], area);
    expect(p.libero).toBe(false);
    expect(sovrappone(p.box, aDestra)).toBe(false);
  });

  test('l’ordine dei lati si può cambiare', () => {
    expect(scegliLato(scritta, [], area, ['sopra', 'destra']).lato).toBe('sopra');
  });
});
