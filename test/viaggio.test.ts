import { describe, expect, test } from 'vitest';
import { pianifica, REGOLE, type Richiesta } from '../src/viaggio.js';
import type { Luogo } from '../src/luoghi.js';
import type { Punto } from '../src/proiezione.js';

// una strada dritta verso nord: 1 grado = 111,2 km di linea, per 1,15 di curve
const punti: Punto[] = Array.from({ length: 21 }, (_, i) => [10, 40 + i]);
const sosta = (lat: number, altro: Partial<Luogo> = {}): Luogo => ({
  id: `s${lat}`, nome: `Sosta ${lat}`, tipo: 'sosta', posizione: [10.02, lat], servizi: [], posti: 20, nota: '', da: 'Sandro', il: '2026-11-02', ...altro,
});
const richiesta = (fino: number, altro: Partial<Richiesta> = {}): Richiesta => ({
  tratta: punti.slice(0, fino + 1), luoghi: [], partenza: 6 * 60, giaGuidati: 0, sorvegliate: false, docce: false, ...altro,
});
const tutte = Array.from({ length: 60 }, (_, i) => sosta(40 + i * 0.33));

describe('ore di guida (regole semplificate)', () => {
  test('viaggio corto: nessuna sosta', () => {
    const v = pianifica(richiesta(2, { luoghi: tutte }));
    expect(v.soste).toEqual([]);
    expect(v.arrivo).toBe(v.partenza + v.guida);
  });
  test('la pausa arriva prima delle quattro ore e mezza', () => {
    const v = pianifica(richiesta(4, { luoghi: tutte }));
    expect(v.soste).toHaveLength(1);
    const [s] = v.soste;
    expect(s!.tipo).toBe('pausa');
    expect(s!.guidati).toBeLessThanOrEqual(REGOLE.blocco - REGOLE.margine);
    expect(s!.guidati).toBeGreaterThan(REGOLE.blocco - 60);
    expect(s!.ripartenza - s!.arrivo).toBe(REGOLE.pausa);
    expect(v.arrivo).toBe(v.partenza + v.guida + REGOLE.pausa);
  });
  test('nessun blocco supera il limite e nessuna giornata le nove ore', () => {
    const v = pianifica(richiesta(20, { luoghi: tutte }));
    let giorno = 0;
    for (const s of v.soste) {
      expect(s.guidati).toBeLessThanOrEqual(REGOLE.blocco);
      giorno += s.guidati;
      expect(giorno).toBeLessThanOrEqual(REGOLE.giorno);
      if (s.tipo === 'notte') {
        giorno = 0;
        expect(s.ripartenza - s.arrivo).toBe(REGOLE.riposo);
      }
    }
    expect(v.soste.some((s) => s.tipo === 'notte')).toBe(true);
    expect(v.scoperto).toBe(false);
  });
  test('le ore già fatte accorciano la prima tappa', () => {
    const fresco = pianifica(richiesta(6, { luoghi: tutte })).soste[0]!;
    const stanco = pianifica(richiesta(6, { luoghi: tutte, giaGuidati: 7 * 60 })).soste[0]!;
    expect(stanco.km).toBeLessThan(fresco.km);
    expect(stanco.tipo).toBe('notte');
    expect(stanco.guidati).toBeLessThanOrEqual(120);
  });
  test('ore finite: fermati subito', () => {
    const v = pianifica(richiesta(3, { luoghi: tutte, giaGuidati: 9 * 60 }));
    expect(v.soste[0]).toMatchObject({ tipo: 'notte', km: 0, guidati: 0, prima: true });
    expect(v.scoperto).toBe(false);
  });
  test('con pochi minuti di blocco la pausa si fa prima di partire', () => {
    const v = pianifica(richiesta(3, { luoghi: tutte, giaGuidati: 4 * 60 }));
    expect(v.soste[0]).toMatchObject({ tipo: 'pausa', km: 0, prima: true });
    expect(v.scoperto).toBe(false);
  });
  test('di notte si preferisce la sorvegliata, anche un po’ prima', () => {
    const v = pianifica(richiesta(12, { luoghi: [...tutte.filter((l) => l.posizione[1] < 44 || l.posizione[1] > 45.5), sosta(44.3, { id: 'g', servizi: ['sorvegliato'] }), sosta(44.6, { id: 'n' })] }));
    const notte = v.soste.find((s) => s.tipo === 'notte')!;
    expect(notte.luogo?.id).toBe('g');
  });
  test('se dopo la pausa non resta dove arrivare, si dorme dove ci si è fermati', () => {
    // due soste, a circa 200 e 490 km: dopo la seconda restano due ore di giornata e più avanti, a tiro, non c'è niente
    const v = pianifica(richiesta(20, { luoghi: [sosta(41.55), sosta(43.8)] }));
    expect(v.soste[0]!.tipo).toBe('pausa');
    expect(v.soste[1]).toMatchObject({ tipo: 'notte', luogo: { id: 's43.8' } });
    expect(v.soste[1]!.ripartenza - v.soste[1]!.arrivo).toBe(REGOLE.riposo);
    expect(v.soste[2]!.arrivo).toBeGreaterThan(v.soste[1]!.ripartenza);
  });
  test('la sorvegliata a due passi dall’ultima sosta non vale: si va avanti', () => {
    const v = pianifica(richiesta(12, { luoghi: [sosta(42.3), sosta(42.55, { id: 'vicina', servizi: ['sorvegliato'] }), sosta(43)] }));
    expect(v.soste[0]!.luogo?.id).toBe('s42.3');
    expect(v.soste[1]).toMatchObject({ tipo: 'notte', luogo: { id: 's43' } });
  });
  test('si scartano le soste lontane dalla strada, le officine e quelle senza il servizio chiesto', () => {
    const lontana = sosta(42.5, { id: 'lontana', posizione: [11, 42.5] });
    const officina = sosta(42.5, { id: 'off', tipo: 'officina' });
    const v = pianifica(richiesta(4, { luoghi: [lontana, officina, sosta(42.3, { id: 'ok' })] }));
    expect(v.soste[0]!.luogo?.id).toBe('ok');
    const conDocce = pianifica(richiesta(4, { luoghi: [sosta(42.3, { id: 'no' }), sosta(42, { id: 'si', servizi: ['docce'] })], docce: true }));
    expect(conDocce.soste[0]!.luogo?.id).toBe('si');
  });
  test('se non c’è dove fermarsi lo dice, senza inventare', () => {
    const v = pianifica(richiesta(6));
    expect(v.scoperto).toBe(true);
    expect(v.soste[0]!.luogo).toBeNull();
  });
});
