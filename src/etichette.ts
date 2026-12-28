// Dove mettere una scritta accanto a un punto della mappa senza che qualcosa la copra.
export type Box = [number, number, number, number];
export type Lato = 'destra' | 'sinistra' | 'sotto' | 'sopra';
export type Scritta = {
  /** Il punto a cui si riferisce, in pixel. */
  x: number;
  y: number;
  largo: number;
  alto: number;
  /** Quanto stare lontani dal punto, in orizzontale e in verticale. */
  stacco: { x: number; y: number };
};
export type Posto = { lato: Lato; box: Box; libero: boolean };

const LATI: Lato[] = ['destra', 'sinistra', 'sotto', 'sopra'];
/** Quanto ci si allontana, un giro alla volta. */
const GIRI = [0, 14, 30, 50, 74, 104];
/** Di quanto si scorre lungo il lato, in scritte, quando in mezzo non c'è posto. */
const SCORRI = [0, -0.6, 0.6, -1.2, 1.2];

/** Prima vicino e in mezzo al lato; scorrere di lato «costa» come allontanarsi un po’. */
const PROVE = GIRI.flatMap((piu) => SCORRI.map((scorri) => ({ piu, scorri, costo: piu + (scorri ? 6 + Math.abs(scorri) * 14 : 0) }))).sort((a, b) => a.costo - b.costo);

const comune = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
export const sovrappone = (a: Box, b: Box) => comune(a, b) > 0;

function riquadro(s: Scritta, lato: Lato, piu: number, scorri: number, larghezza: number): Box {
  const orizzontale = lato === 'destra' || lato === 'sinistra';
  const verso = lato === 'destra' || lato === 'sotto' ? 1 : -1;
  // sopra e sotto la scritta può scivolare di lato quanto serve per restare nella mappa
  const dentro = (v: number) => Math.min(Math.max(v, s.largo / 2 + 2), larghezza - s.largo / 2 - 2);
  const cx = orizzontale ? s.x + verso * (s.stacco.x + piu + s.largo / 2) : dentro(s.x + scorri * s.largo);
  const cy = orizzontale ? s.y + scorri * s.alto * 2 : s.y + verso * (s.stacco.y + piu + s.alto / 2);
  return [cx - s.largo / 2, cy - s.alto / 2, cx + s.largo / 2, cy + s.alto / 2];
}

/** Il primo lato libero; se non ce n'è nessuno, quello dove si copre di meno. */
export function scegliLato(s: Scritta, occupati: Box[], area: { largo: number; alto: number }, ordine: Lato[] = LATI): Posto {
  let migliore: Posto | null = null;
  let coperto = Infinity;
  for (const { piu, scorri } of PROVE) {
    for (const lato of ordine) {
      const box = riquadro(s, lato, piu, scorri, area.largo);
      const dentro = box[0] >= 2 && box[2] <= area.largo - 2 && box[1] >= 2 && box[3] <= area.alto - 2;
      // fuori dalla mappa vale come coperto del tutto, e anche di più
      const quanto = occupati.reduce((t, o) => t + comune(o, box), dentro ? 0 : s.largo * s.alto * 100);
      if (quanto === 0) return { lato, box, libero: true };
      if (quanto < coperto) {
        coperto = quanto;
        migliore = { lato, box, libero: false };
      }
    }
  }
  return migliore!;
}
