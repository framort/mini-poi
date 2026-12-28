// I punti sulla mappa: filtri, gruppi e quelli aggiunti da chi guarda.
import type { Punto } from './proiezione.js';

export const TIPI = ['sosta', 'officina', 'magazzino', 'lavaggio'] as const;
export type Tipo = (typeof TIPI)[number];
export const SERVIZI = ['sorvegliato', 'docce', 'ristoro', 'gasolio'] as const;
export type Servizio = (typeof SERVIZI)[number];

export type Luogo = {
  id: string;
  nome: string;
  tipo: Tipo;
  posizione: Punto;
  servizi: Servizio[];
  /** Stalli per i mezzi pesanti (solo soste). */
  posti: number;
  nota: string;
  da: string;
  /** AAAA-MM-GG */
  il: string;
  mio?: boolean;
};

export type Filtri = { tipi: Tipo[]; sorvegliate: boolean; docce: boolean };

export const haServizi = (l: Luogo, f: Pick<Filtri, 'sorvegliate' | 'docce'>) =>
  (!f.sorvegliate || l.servizi.includes('sorvegliato')) && (!f.docce || l.servizi.includes('docce'));

/** «Sorvegliate» e «docce» valgono per le soste: non nascondono officine e magazzini. */
export const filtra = (luoghi: Luogo[], f: Filtri) =>
  luoghi.filter((l) => f.tipi.includes(l.tipo) && (l.tipo !== 'sosta' || haServizi(l, f)));

export type Gruppo<T> = { x: number; y: number; membri: T[] };

/** Unisce i punti che sullo schermo stanno a meno di `raggio` pixel. */
export function raggruppa<T extends { x: number; y: number }>(punti: T[], raggio: number): Gruppo<T>[] {
  const gruppi: Gruppo<T>[] = [];
  for (const p of punti) {
    const g = gruppi.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < raggio);
    if (!g) gruppi.push({ x: p.x, y: p.y, membri: [p] });
    else {
      g.membri.push(p);
      g.x += (p.x - g.x) / g.membri.length;
      g.y += (p.y - g.y) / g.membri.length;
    }
  }
  return gruppi;
}

type Bozza = { nome: unknown; tipo: unknown; posizione: unknown; servizi: unknown; nota: unknown; da: unknown };

const posizioneValida = (p: unknown): p is Punto =>
  Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v)) && p[0] >= -12 && p[0] <= 35 && p[1] >= 34 && p[1] <= 62;

export function nuovoLuogo(b: Bozza, oggi: string, numero: number): Luogo {
  const nome = String(b.nome).trim().slice(0, 60);
  if (!nome) throw new Error('Serve un nome.');
  if (!TIPI.includes(b.tipo as Tipo)) throw new Error('Tipo sconosciuto.');
  if (!posizioneValida(b.posizione)) throw new Error('Il punto è fuori dalla mappa.');
  return {
    id: `mio-${numero}`, nome, tipo: b.tipo as Tipo, posizione: b.posizione,
    servizi: (Array.isArray(b.servizi) ? b.servizi : []).filter((s): s is Servizio => SERVIZI.includes(s)),
    posti: 0, nota: String(b.nota).trim().slice(0, 240), da: String(b.da).slice(0, 30), il: oggi, mio: true,
  };
}

/** Rilegge i punti salvati nel browser, scartando quelli che non tornano. */
export function daTesto(salvato: string | null): Luogo[] {
  try {
    const elenco: unknown = JSON.parse(salvato ?? '[]');
    if (!Array.isArray(elenco)) return [];
    return elenco.flatMap((l) => {
      try {
        const n = Number(String(l.id).replace('mio-', ''));
        return Number.isInteger(n) ? [nuovoLuogo(l, /^\d{4}-\d{2}-\d{2}$/.test(l.il) ? l.il : '', n)] : [];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}
