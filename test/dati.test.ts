import { describe, expect, it } from 'vitest';
import { LUOGHI, OGGI } from '../src/dati/punti.js';
import { distanzaDallaTratta, lunghezze } from '../src/geo.js';
import { CITTA, CURVE, percorso, TRATTI } from '../src/strade.js';
import { pianifica } from '../src/viaggio.js';

const soste = LUOGHI.filter((l) => l.tipo === 'sosta');

describe('i punti inventati', () => {
  it('hanno nomi e identificativi tutti diversi', () => {
    expect(new Set(LUOGHI.map((l) => l.nome)).size).toBe(LUOGHI.length);
    expect(new Set(LUOGHI.map((l) => l.id)).size).toBe(LUOGHI.length);
  });

  it('non hanno date future né di domenica', () => {
    for (const l of LUOGHI) {
      expect(l.il <= OGGI).toBe(true);
      expect(new Date(`${l.il}T12:00:00Z`).getUTCDay()).not.toBe(0);
    }
  });

  it('su ogni tratto lasciano al massimo 110 km senza una sosta', () => {
    const citta = (id: string) => CITTA.find((c) => c.id === id)!.p;
    for (const [a, b, via = []] of TRATTI) {
      const linea = [citta(a), ...via, citta(b)];
      const km = soste
        .map((l) => distanzaDallaTratta(l.posizione, linea))
        .filter((d) => d.scarto <= 12)
        .map((d) => d.lungo)
        .sort((x, y) => x - y);
      const fermate = [0, ...km, lunghezze(linea).at(-1)!];
      const vuoto = Math.max(...fermate.slice(1).map((v, i) => (v - fermate[i]!) * CURVE));
      expect(vuoto, `${a}-${b}`).toBeLessThanOrEqual(110);
    }
  });

  it('da qualsiasi città a qualsiasi altra c’è sempre un posto dove fermarsi', () => {
    const buchi: string[] = [];
    for (const da of CITTA)
      for (const a of CITTA) {
        if (da.id === a.id) continue;
        const v = pianifica({ tratta: percorso(da.id, a.id)!.punti, luoghi: LUOGHI, partenza: 420, giaGuidati: 0, sorvegliate: false, docce: false });
        if (v.scoperto) buchi.push(`${da.id}-${a.id}`);
      }
    expect(buchi).toEqual([]);
  });
});
