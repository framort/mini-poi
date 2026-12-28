import { describe, expect, test } from 'vitest';
import { filtra, raggruppa, nuovoLuogo, daTesto } from '../src/luoghi.js';
import { LUOGHI } from '../src/dati/punti.js';
import { percorso, ESEMPI, TRATTI } from '../src/strade.js';
import { distanzaDallaTratta } from '../src/geo.js';
import { pianifica } from '../src/viaggio.js';

describe('filtri', () => {
  test('per tipo e per servizio insieme', () => {
    const f = filtra(LUOGHI, { tipi: ['sosta'], sorvegliate: true, docce: true });
    expect(f.length).toBeGreaterThan(5);
    expect(f.every((l) => l.tipo === 'sosta' && l.servizi.includes('sorvegliato') && l.servizi.includes('docce'))).toBe(true);
  });
  test('i servizi delle soste non nascondono le officine', () => {
    expect(filtra(LUOGHI, { tipi: ['officina'], sorvegliate: true, docce: true }).length).toBeGreaterThan(5);
  });
});

describe('gruppi sulla mappa', () => {
  test('i vicini si uniscono, i lontani no, nessuno si perde', () => {
    const g = raggruppa([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 5, y: 5 }, { id: 'c', x: 100, y: 0 }], 20);
    expect(g.map((x) => x.membri.length).sort()).toEqual([1, 2]);
    expect(g.find((x) => x.membri.length === 2)).toMatchObject({ x: 2.5, y: 2.5 });
  });
});

describe('punto aggiunto da chi guarda', () => {
  const dati = { nome: ' Piazzale dietro il mulino ', tipo: 'sosta', posizione: [9.5, 45.2], servizi: ['docce'], nota: 'ok', da: 'Katia' };
  test('viene ripulito e marcato come mio', () => {
    expect(nuovoLuogo(dati, '2026-11-26', 3)).toMatchObject({ id: 'mio-3', nome: 'Piazzale dietro il mulino', mio: true, il: '2026-11-26' });
  });
  test('senza nome o fuori mappa non si salva', () => {
    expect(() => nuovoLuogo({ ...dati, nome: '  ' }, '2026-11-26', 1)).toThrow();
    expect(() => nuovoLuogo({ ...dati, posizione: [200, 45] }, '2026-11-26', 1)).toThrow();
    expect(() => nuovoLuogo({ ...dati, tipo: 'castello' }, '2026-11-26', 1)).toThrow();
  });
  test('dal browser tornano solo punti validi', () => {
    const buono = nuovoLuogo(dati, '2026-11-26', 1);
    expect(daTesto(JSON.stringify([buono, { nome: 'x' }, 3]))).toEqual([buono]);
    expect(daTesto('{')).toEqual([]);
    expect(daTesto(null)).toEqual([]);
  });
});

describe('dati inventati', () => {
  test('almeno settanta punti, nomi tutti diversi, di tutti i tipi', () => {
    expect(LUOGHI.length).toBeGreaterThanOrEqual(70);
    expect(new Set(LUOGHI.map((l) => l.nome)).size).toBe(LUOGHI.length);
    expect(new Set(LUOGHI.map((l) => l.id)).size).toBe(LUOGHI.length);
    expect(new Set(LUOGHI.map((l) => l.tipo)).size).toBe(4);
  });
  test('stanno lungo le strade e sono stati segnati entro oggi, mai di domenica', () => {
    const tutte = TRATTI.map(([a, b]) => percorso(a, b)!.punti);
    for (const l of LUOGHI) {
      expect(Math.min(...tutte.map((t) => distanzaDallaTratta(l.posizione, t).scarto)), l.nome).toBeLessThan(12);
      expect(l.il <= '2026-11-26').toBe(true);
      expect(new Date(l.il + 'T12:00:00Z').getUTCDay(), l.nome).not.toBe(0);
    }
  });
  test('sulle tratte di esempio c’è sempre dove fermarsi, nei due versi', () => {
    for (const [a, b] of [...ESEMPI, ...ESEMPI.map(([x, y]) => [y, x])]) {
      for (const giaGuidati of [0, 60, 120, 180, 240, 300, 360, 420]) {
        const v = pianifica({ tratta: percorso(a!, b!)!.punti, luoghi: LUOGHI, partenza: 420, giaGuidati, sorvegliate: false, docce: false });
        expect(v.soste.filter((s) => !s.luogo && !s.prima).map((s) => `${a}-${b} dopo ${giaGuidati}: km ${Math.round(s.km)}`)).toEqual([]);
      }
    }
  });
});
