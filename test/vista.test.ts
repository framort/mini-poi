import { describe, expect, test } from 'vitest';
import { adatta, ingrandisci, schermo, mondo, ora, giorno, durata, LIMITI } from '../src/vista.js';

describe('inquadratura della mappa', () => {
  test('la tratta intera sta dentro, centrata', () => {
    const v = adatta([[0, 0], [1000, 500]], 800, 600, 50);
    expect([v.x, v.y]).toEqual([500, 250]);
    expect(v.scala).toBeCloseTo(1000 / 700, 6);
  });
  test('andata e ritorno fra schermo e mappa', () => {
    const v = { x: 100, y: -40, scala: 2 };
    expect(schermo(v, 800, 600, mondo(v, 800, 600, [10, 20]))).toEqual([10, 20]);
  });
  test('lo zoom tiene fermo il punto sotto il dito e resta nei limiti', () => {
    const v = { x: 0, y: 0, scala: 4 };
    const prima = mondo(v, 800, 600, [600, 100]);
    const dopo = ingrandisci(v, 800, 600, 2, [600, 100]);
    expect(dopo.scala).toBe(2);
    expect(mondo(dopo, 800, 600, [600, 100])).toEqual(prima);
    expect(ingrandisci(v, 800, 600, 1000, [0, 0]).scala).toBe(LIMITI.vicino);
    expect(ingrandisci(v, 800, 600, 0.001, [0, 0]).scala).toBe(LIMITI.lontano);
  });
});

describe('orari', () => {
  test('dai minuti al giorno e all’ora', () => {
    expect(ora(6 * 60 + 5)).toBe('06:05');
    expect(ora(1440 + 30)).toBe('00:30');
    expect(giorno(600)).toBe('gio 26');
    expect(giorno(1440 * 4 + 10)).toBe('lun 30');
    expect(giorno(1440 * 5)).toBe('mar 1');
    expect(durata(45)).toBe('45 min');
    expect(durata(540)).toBe('9 h');
    expect(durata(275)).toBe('4 h 35');
  });
});
