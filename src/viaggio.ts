// Dove fermarsi prima che finiscano le ore. Regole SEMPLIFICATE, di esempio:
// non è uno strumento per rispettare i tempi di guida e di riposo previsti dalla legge.
import { distanzaDallaTratta, lunghezze } from './geo.js';
import { haServizi, type Luogo } from './luoghi.js';
import type { Punto } from './proiezione.js';
import { CURVE } from './strade.js';

export const REGOLE = {
  /** Minuti di guida prima di una pausa. */
  blocco: 270,
  pausa: 45,
  /** Minuti di guida in una giornata. */
  giorno: 540,
  riposo: 660,
  /** Con meno di così a disposizione, la sosta si fa prima di partire. */
  minimoPerPartire: 90,
  /** Ci si ferma con questo anticipo. */
  margine: 10,
  kmOra: 70,
  /** Quanto si è disposti a uscire dalla strada, in km. */
  corridoio: 12,
  /** Di notte si accetta di fermarsi fino a tanti km prima, pur di dormire sorvegliati. */
  rinuncia: 90,
};

export type Richiesta = {
  tratta: Punto[];
  luoghi: Luogo[];
  /** Minuti dalla mezzanotte del primo giorno. */
  partenza: number;
  /** Minuti già guidati oggi. */
  giaGuidati: number;
  sorvegliate: boolean;
  docce: boolean;
};

export type Sosta = {
  tipo: 'pausa' | 'notte';
  luogo: Luogo | null;
  /** Chilometro della tratta. */
  km: number;
  /** Minuti guidati dalla sosta precedente (o dalla partenza). */
  guidati: number;
  arrivo: number;
  ripartenza: number;
  /** Si fa dove si è, prima di muoversi. */
  prima?: true;
};

export type Viaggio = { soste: Sosta[]; km: number; guida: number; partenza: number; arrivo: number; scoperto: boolean };

const minuti = (km: number) => Math.round((km / REGOLE.kmOra) * 60);

export function pianifica(r: Richiesta): Viaggio {
  const totale = lunghezze(r.tratta).at(-1)! * CURVE;
  const candidate = r.luoghi
    .filter((l) => l.tipo === 'sosta' && haServizi(l, r))
    .map((l) => {
      const d = distanzaDallaTratta(l.posizione, r.tratta);
      return { l, km: d.lungo * CURVE, scarto: d.scarto };
    })
    .filter((c) => c.scarto <= REGOLE.corridoio)
    .sort((a, b) => a.km - b.km);

  const soste: Sosta[] = [];
  let qui = 0;
  let ora = r.partenza;
  let oggi = Math.min(r.giaGuidati, REGOLE.giorno);
  let blocco = oggi % REGOLE.blocco;

  while (totale - qui > 0.5) {
    const restaBlocco = REGOLE.blocco - blocco;
    const restaGiorno = REGOLE.giorno - oggi;
    const disponibili = Math.min(restaBlocco, restaGiorno);
    if (minuti(totale - qui) <= disponibili) break;

    // se dopo la pausa resterebbe poca guida, tanto vale dormire lì
    const tipo = restaGiorno <= restaBlocco + REGOLE.minimoPerPartire ? 'notte' : 'pausa';
    if (qui === 0 && disponibili < REGOLE.minimoPerPartire) {
      const fine = ora + (tipo === 'notte' ? REGOLE.riposo : REGOLE.pausa);
      soste.push({ tipo, luogo: null, km: 0, guidati: 0, arrivo: ora, ripartenza: fine, prima: true });
      ora = fine;
      blocco = 0;
      if (tipo === 'notte') oggi = 0;
      continue;
    }
    const raggio = (Math.max(0, disponibili - REGOLE.margine) / 60) * REGOLE.kmOra;
    const entro = candidate.filter((c) => c.km > qui + 1 && c.km <= qui + raggio);
    let scelta = entro.at(-1);
    if (tipo === 'notte' && scelta) {
      // ma non a due passi da dove ci si è appena fermati: sarebbe una pausa inutile prima della notte
      const minimo = qui > 0 ? qui + REGOLE.kmOra : 0;
      const sicura = entro.findLast((c) => c.l.servizi.includes('sorvegliato') && c.km >= scelta!.km - REGOLE.rinuncia && c.km >= minimo);
      scelta = sicura ?? scelta;
    }
    // con quel che resta non si arriva da nessuna parte: meglio dormire dove ci si è appena fermati
    const prima = soste.at(-1);
    if (!scelta && tipo === 'notte' && disponibili < REGOLE.blocco && prima?.tipo === 'pausa' && prima.luogo) {
      prima.tipo = 'notte';
      ora = prima.ripartenza = prima.arrivo + REGOLE.riposo;
      oggi = 0;
      blocco = 0;
      continue;
    }
    const km = scelta?.km ?? qui + raggio;
    const guidati = Math.min(disponibili, minuti(km - qui));
    ora += guidati;
    const durata = tipo === 'notte' ? REGOLE.riposo : REGOLE.pausa;
    soste.push({ tipo, luogo: scelta?.l ?? null, km, guidati, arrivo: ora, ripartenza: ora + durata });
    ora += durata;
    qui = km;
    blocco = 0;
    oggi = tipo === 'notte' ? 0 : oggi + guidati;
  }

  const arrivo = ora + minuti(totale - qui);
  return {
    soste, km: totale, partenza: r.partenza, arrivo,
    guida: soste.reduce((s, x) => s + x.guidati, 0) + minuti(totale - qui),
    scoperto: soste.some((s) => !s.luogo && !s.prima),
  };
}
