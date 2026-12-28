// La mappa: contorni, tratta, punti raggruppati, sosta e camion. Disegna in SVG;
// le misure dei segni restano in pixel a qualunque zoom.
import { scegliLato, sovrappone, type Box, type Lato } from '../etichette.js';
import { raggruppa, type Luogo } from '../luoghi.js';
import { proietta, type Punto } from '../proiezione.js';
import { CITTA } from '../strade.js';
import { distanzaDallaTratta } from '../geo.js';
import { pulisci } from '../testo.js';
import { adatta, ingrandisci, mondo, schermo, type Vista } from '../vista.js';

export const LETTERE = { sosta: 'P', officina: 'O', magazzino: 'M', lavaggio: 'L' } as const;

export type Disegno = {
  luoghi: Luogo[];
  tratta: Punto[];
  citta: string[];
  soste: { n: number; luogo: Luogo | null; dove: Punto; tipo: 'pausa' | 'notte' }[];
  scelto: string;
  camion: Punto | null;
};

type Eventi = { tocca(id: string): void; vuoto(p: Punto2): void; senzaMappa(): void };
type Punto2 = [number, number];

const NS = 'http://www.w3.org/2000/svg';
const PRINCIPALI = new Set(['lis', 'mad', 'bar', 'par', 'mil', 'rom', 'ber', 'mon', 'vie', 'var', 'bud', 'sof', 'buc', 'ams', 'cop', 'bri', 'sev', 'lio']);

export function creaMappa(svg: SVGSVGElement, eventi: Eventi) {
  let vista: Vista = { x: 0, y: 0, scala: 5 };
  let dati: Disegno | null = null;
  let vicini = new Set<string>();
  let [largo, alto] = [svg.clientWidth, svg.clientHeight];

  const strato = (classe: string) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', classe);
    svg.appendChild(g);
    return g;
  };
  const terra = strato('m-terra');
  const tratta = strato('m-tratta');
  const citta = strato('m-citta');
  const punti = strato('m-punti');
  const soste = strato('m-soste');
  // partenza, arrivo e «stanotte» stanno sopra a tutti i segni: non li copre niente
  const nomi = strato('m-nomi');
  const righello = document.createElement('canvas').getContext('2d')!;
  const misura = (testo: string, font: string) => ((righello.font = font), Math.ceil(righello.measureText(testo).width));
  Promise.all([document.fonts.load('700 17px MPSerif'), document.fonts.load('600 12.5px MPSans')]).then(() => disegna());
  const camion = strato('m-camion');

  fetch('mappa.json')
    .then((r) => {
      if (!r.ok) throw new Error(`mappa.json: ${r.status}`);
      return r.json() as Promise<{ terra: string; confini: string }>;
    })
    .then((m) => {
      terra.innerHTML = '<path class="costa"/><path class="suolo"/><path class="confini"/>';
      terra.children[0]!.setAttribute('d', m.terra);
      terra.children[1]!.setAttribute('d', m.terra);
      terra.children[2]!.setAttribute('d', m.confini);
    })
    .catch(() => {
      terra.innerHTML = '';
      eventi.senzaMappa();
    });

  const metri = (p: Punto) => proietta(p);
  const px = (p: Punto) => schermo(vista, largo, alto, metri(p));
  const fuori = ([x, y]: Punto2, m = 40) => x < -m || y < -m || x > largo + m || y > alto + m;
  // i segni si disegnano in coordinate della mappa e si riportano a misura di pixel
  const qui = (p: Punto2) => `translate(${p[0]} ${p[1]}) scale(${vista.scala})`;

  function disegna() {
    if (!largo || !alto) return;
    svg.setAttribute('viewBox', `${vista.x - (largo / 2) * vista.scala} ${vista.y - (alto / 2) * vista.scala} ${largo * vista.scala} ${alto * vista.scala}`);
    if (!dati) return;
    const d = dati;
    // ridisegnando i segni, chi usa la tastiera non deve perdere il posto
    const attivo = document.activeElement;
    const fuoco = attivo && attivo !== svg && svg.contains(attivo) ? (attivo.getAttribute('data-id') ?? '') : null;
    const linea = d.tratta.map((p, i) => `${i ? 'L' : 'M'}${metri(p).map((v) => v.toFixed(1)).join(' ')}`).join('');
    tratta.innerHTML = `<path class="sotto" d="${linea}"/><path class="filo" d="${linea}"/>`;

    // prima i segni: i nomi delle città si scansano
    const occupati: Box[] = d.soste.map((t) => { const [x, y] = px(t.luogo?.posizione ?? t.dove); return [x - 15, y - 40, x + 15, y + 2]; });
    occupati.push([0, 0, largo, 60], [largo - 58, alto - 162, largo, alto], [0, alto - 26, 170, alto]);
    const capo = (id: string) => id === d.citta[0] || id === d.citta.at(-1);
    const scritte = CITTA.filter((c) => d.citta.includes(c.id) || vista.scala < 3.2 || PRINCIPALI.has(c.id))
      .sort((a, b) => Number(capo(b.id)) - Number(capo(a.id)) || Number(d.citta.includes(b.id)) - Number(d.citta.includes(a.id)));
    const area = { largo, alto };
    const scritta = (box: Box, testo: string, classe: string) => `<text class="${classe}" x="${((box[0] + box[2]) / 2).toFixed(1)}" y="${((box[1] + box[3]) / 2 + (classe === 'capo' ? 6 : 4.5)).toFixed(1)}" text-anchor="middle">${testo}</text>`;
    const inCima: string[] = [];
    for (const c of scritte.filter((c) => capo(c.id))) {
      const [x, y] = px(c.p);
      if (fuori([x, y], 0)) continue;
      const { box } = scegliLato({ x, y, largo: misura(c.nome, '700 17px MPSerif') + 6, alto: 24, stacco: { x: 9, y: 8 } }, occupati, area);
      occupati.push(box);
      inCima.push(`<g transform="${qui(mondo(vista, largo, alto, [0, 0]))}">${scritta(box, c.nome, 'capo')}</g>`);
    }
    const notte = d.soste.find((t) => t.tipo === 'notte');
    if (notte) {
      const [x, y] = px(notte.luogo?.posizione ?? notte.dove);
      if (!fuori([x, y], 0)) {
        const lati: Lato[] = ['sopra', 'destra', 'sinistra', 'sotto'];
        const { box } = scegliLato({ x, y: y - 20, largo: 68, alto: 22, stacco: { x: 18, y: 23 } }, occupati, area, lati);
        occupati.push(box);
        inCima.push(`<g class="bandiera" transform="${qui(mondo(vista, largo, alto, [0, 0]))}"><rect x="${box[0].toFixed(1)}" y="${box[1].toFixed(1)}" width="68" height="22" rx="11"/>${scritta(box, 'stanotte', 'sera')}</g>`);
      }
    }
    nomi.innerHTML = inCima.join('');
    // nessun altro nome sopra il pallino di un'altra città
    for (const c of scritte) { const [x, y] = px(c.p); occupati.push([x - 5, y - 5, x + 5, y + 5]); }

    const usati = new Set(d.soste.map((t) => t.luogo?.id));
    const liberi = d.luoghi
      .filter((l) => !usati.has(l.id))
      .map((l) => { const s = px(l.posizione); return { x: s[0], y: s[1], l }; })
      .filter((p) => !fuori([p.x, p.y]));
    // pallino piccolo: i punti fuori strada, e con tutta l'Europa in vista anche gli altri
    const lontano = (l: Luogo) => d.tratta.length > 0 && l.id !== d.scelto && !l.mio && (vista.scala > 2.2 || (vista.scala > 0.65 && !vicini.has(l.id)));
    const disegnaGruppi = (quali: typeof liberi) => raggruppa(quali, vista.scala < 1 ? 14 : 30)
      .map((g) => {
        const centro = mondo(vista, largo, alto, [g.x, g.y]);
        occupati.push([g.x - 13, g.y - 13, g.x + 13, g.y + 13]);
        if (g.membri.length > 1) {
          return `<g class="gruppo" tabindex="-1" role="button" data-gruppo="${g.x.toFixed(0)},${g.y.toFixed(0)}" aria-label="${g.membri.length} punti vicini: ingrandisci" transform="${qui(centro)}"><circle class="bersaglio" r="20"/><circle class="fondo" r="13"/><text y="4.5">${g.membri.length}</text></g>`;
        }
        const l = g.membri[0]!.l;
        return pin(l, centro, l.id === d.scelto);
      })
      .join('');
    const gruppi = disegnaGruppi(liberi.filter((p) => !lontano(p.l)));

    citta.innerHTML = scritte
      .map((c) => {
        const [x, y] = px(c.p);
        if (fuori([x, y], 0)) return '';
        const segno = `<circle r="${capo(c.id) ? 6 : 2.5}"/>`;
        const classe = `${d.citta.includes(c.id) ? 'in' : ''}${capo(c.id) ? ' capo' : ''}`;
        if (capo(c.id)) return `<g transform="${qui(metri(c.p))}" class="${classe}">${segno}</g>`;
        const posto = scegliLato({ x, y, largo: misura(c.nome, '600 12.5px MPSans') + 4, alto: 16, stacco: { x: 8, y: 6 } }, occupati, area);
        if (!posto.libero || Math.hypot((posto.box[0] + posto.box[2]) / 2 - x, (posto.box[1] + posto.box[3]) / 2 - y) > 60) return '';
        occupati.push(posto.box);
        const [x1, y1, x2, y2] = posto.box;
        return `<g transform="${qui(metri(c.p))}" class="${classe}">${segno}<text x="${((x1 + x2) / 2 - x).toFixed(1)}" y="${((y1 + y2) / 2 - y + 4.5).toFixed(1)}" text-anchor="middle">${c.nome}</text></g>`;
      })
      .join('');

    const sfondo = liberi
      .filter((p) => lontano(p.l) && !occupati.some((o) => sovrappone(o, [p.x - 4, p.y - 4, p.x + 4, p.y + 4])))
      .map((p) => `<g class="punto ${p.l.tipo}" data-id="${p.l.id}" transform="${qui(metri(p.l.posizione))}"><circle class="bersaglio" r="14"/><circle class="fondo" r="3.5"/></g>`)
      .join('');
    punti.innerHTML = sfondo + gruppi;

    const stanotte = d.soste.find((s) => s.tipo === 'notte')?.n;
    soste.innerHTML = [...d.soste]
      .sort((a, b) => Number(a.n === stanotte) - Number(b.n === stanotte))
      .map((s) => {
        const p = metri(s.luogo?.posizione ?? s.dove);
        const nome = s.luogo?.nome ?? 'nessun punto segnato';
        return `<g class="tappa ${s.tipo}${s.luogo ? '' : ' manca'}${s.luogo?.id === d.scelto ? ' scelto' : ''}" tabindex="0" role="button" ${s.luogo ? `data-id="${s.luogo.id}"` : ''} aria-label="Sosta ${s.n}, ${s.tipo}: ${pulisci(nome)}" transform="${qui(p)}"><circle class="bersaglio" r="22"/><path d="M0 0C-4-9-14-13-14-24a14 14 0 1 1 28 0C14-13 4-9 0 0Z"/><text y="-19.5">${s.n}</text></g>`;
      })
      .join('');

    camion.innerHTML = d.camion
      ? `<g transform="${qui(metri(d.camion))}"><circle r="15"/><path d="M-9-5H2v9H-9zM3-2h4l3 3v3H3z"/><circle class="ruota" cx="-5" cy="5" r="2"/><circle class="ruota" cx="6" cy="5" r="2"/></g>`
      : '';
    if (fuoco !== null) (soste.querySelector<SVGElement>(`[data-id="${fuoco}"]`) ?? svg).focus({ preventScroll: true });
  }

  function pin(l: Luogo, p: Punto2, scelto: boolean) {
    return `<g class="pin ${l.tipo}${scelto ? ' scelto' : ''}${l.mio ? ' mio' : ''}" tabindex="-1" role="button" data-id="${l.id}" aria-label="${pulisci(l.nome)}, ${l.tipo}${l.servizi.includes('sorvegliato') ? ', sorvegliata' : ''}" transform="${qui(p)}"><circle class="bersaglio" r="20"/><circle class="fondo" r="${scelto ? 13 : 10}"/>${l.servizi.includes('sorvegliato') ? '<circle class="guardia" r="13.5"/>' : ''}<text y="4">${LETTERE[l.tipo]}</text></g>`;
  }

  // ---------- gesti ----------
  const dita = new Map<number, Punto2>();
  let mosso = 0;
  const dove = (e: { clientX: number; clientY: number }): Punto2 => {
    const r = svg.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const muovi = (v: Vista) => { vista = v; requestAnimationFrame(disegna); };

  svg.addEventListener('pointerdown', (e) => {
    dita.set(e.pointerId, dove(e));
    if (dita.size === 1) mosso = 0;
    else mosso = 99;
  });
  window.addEventListener('pointermove', (e) => {
    const prima = dita.get(e.pointerId);
    if (!prima) return;
    const dopo = dove(e);
    if (dita.size === 2) {
      const altro = [...dita].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prima[0] - altro[0], prima[1] - altro[1]);
      const d1 = Math.hypot(dopo[0] - altro[0], dopo[1] - altro[1]);
      if (d0 > 0) muovi(ingrandisci(vista, largo, alto, d1 / d0, [(dopo[0] + altro[0]) / 2, (dopo[1] + altro[1]) / 2]));
    } else {
      mosso += Math.abs(dopo[0] - prima[0]) + Math.abs(dopo[1] - prima[1]);
      muovi({ ...vista, x: vista.x - (dopo[0] - prima[0]) * vista.scala, y: vista.y - (dopo[1] - prima[1]) * vista.scala });
    }
    dita.set(e.pointerId, dopo);
  });
  const lascia = (e: PointerEvent) => dita.delete(e.pointerId);
  window.addEventListener('pointerup', lascia);
  window.addEventListener('pointercancel', lascia);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    muovi(ingrandisci(vista, largo, alto, Math.exp(-e.deltaY * 0.0016), dove(e)));
  }, { passive: false });

  function attiva(bersaglio: Element, dito: Punto2 | null) {
    const g = bersaglio.closest<SVGGElement>('[data-id], [data-gruppo]');
    if (g?.dataset.id) eventi.tocca(g.dataset.id);
    else if (g?.dataset.gruppo) muovi(ingrandisci(vista, largo, alto, 2.2, g.dataset.gruppo.split(',').map(Number) as Punto2));
    else if (dito) eventi.vuoto(mondo(vista, largo, alto, dito));
  }
  svg.addEventListener('click', (e) => { if (mosso < 6) attiva(e.target as Element, dove(e)); });
  svg.addEventListener('keydown', (e) => {
    const passo = 60 * vista.scala;
    const frecce: Record<string, Punto2> = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
    if (frecce[e.key]) muovi({ ...vista, x: vista.x + frecce[e.key]![0], y: vista.y + frecce[e.key]![1] });
    else if (e.key === '+' || e.key === '=') zoom(1.5);
    else if (e.key === '-') zoom(1 / 1.5);
    else if (e.key === 'Enter' || e.key === ' ') attiva(e.target as Element, null);
    else return;
    e.preventDefault();
  });

  const zoom = (f: number) => muovi(ingrandisci(vista, largo, alto, f, [largo / 2, alto / 2]));

  /** Inquadra la tratta lasciando libero lo spazio coperto dai comandi. */
  function inquadra() {
    if (!dati?.tratta.length || !largo) return;
    const sopra = largo < 700 ? 52 : 40;
    const destra = largo < 700 ? 52 : 24;
    const v = adatta(dati.tratta.map(metri), largo - destra, alto - sopra, largo < 700 ? 30 : 70);
    muovi({ ...v, x: v.x + (destra / 2) * v.scala, y: v.y - (sopra / 2) * v.scala });
  }

  new ResizeObserver(() => {
    const prima = largo;
    [largo, alto] = [svg.clientWidth, svg.clientHeight];
    if (!prima) inquadra();
    else disegna();
  }).observe(svg);

  return {
    mostra(d: Disegno, riquadra = false) {
      dati = d;
      vicini = new Set(d.tratta.length ? d.luoghi.filter((l) => distanzaDallaTratta(l.posizione, d.tratta).scarto <= 25).map((l) => l.id) : []);
      if (riquadra) inquadra();
      disegna();
    },
    inquadra,
    zoom,
    centro: (): Punto2 => [vista.x, vista.y],
    vai(p: Punto, scala = 1.2) { muovi({ ...vista, x: metri(p)[0], y: metri(p)[1], scala: Math.min(vista.scala, scala) }); },
  };
}
