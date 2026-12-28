// La pagina: tiene le scelte, fa i conti del viaggio e disegna pannello e mappa.
import { OGGI, LUOGHI } from '../dati/punti.js';
import { puntoA } from '../geo.js';
import { daTesto, filtra, nuovoLuogo, SERVIZI, TIPI, type Filtri, type Luogo, type Tipo } from '../luoghi.js';
import { inverso, type Punto } from '../proiezione.js';
import { CITTA, CURVE, ESEMPI, percorso, type Percorso } from '../strade.js';
import { pulisci } from '../testo.js';
import { pianifica, REGOLE, type Sosta, type Viaggio } from '../viaggio.js';
import { durata, giorno, ora } from '../vista.js';
import { creaMappa, LETTERE } from './mappa.js';

const CHIAVI = { scelte: 'mini-poi:scelte', miei: 'mini-poi:punti', tema: 'mini-poi:tema' };
const leggi = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const scrivi = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* senza memoria si continua */ } };

type Scelte = { da: string; a: string; guidati: number; partenza: number; chi: 'Sandro' | 'Katia'; filtri: Filtri };
const INIZIO: Scelte = { da: 'rot', a: 'ver', guidati: 0, partenza: 7 * 60, chi: 'Sandro', filtri: { tipi: [...TIPI], sorvegliate: false, docce: false } };

function rilette(): Scelte {
  try {
    const s = { ...INIZIO, ...(JSON.parse(leggi(CHIAVI.scelte) ?? '{}') as Partial<Scelte>) };
    const citta = (id: string) => CITTA.some((c) => c.id === id);
    const buone = citta(s.da) && citta(s.a) && Number.isFinite(s.guidati) && Number.isFinite(s.partenza) && Array.isArray(s.filtri?.tipi);
    return buone ? s : INIZIO;
  } catch {
    return INIZIO;
  }
}

let scelte = rilette();
let miei = daTesto(leggi(CHIAVI.miei));
let vistaPannello: 'viaggio' | 'punti' = 'viaggio';
let scelto = '';
let cerca = '';
let aggiunta = false;
let camion: Punto | null = null;
let animazione = 0;
let strada: Percorso | null = null;
let viaggio: Viaggio | null = null;

const $ = <T extends Element = HTMLElement>(s: string, dentro: ParentNode = document) => dentro.querySelector<T>(s)!;
const tutti = () => [...LUOGHI, ...miei];
const scorrimento = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Come ritrovare un elemento dopo che la sua parte di pagina è stata ridisegnata. */
function indirizzo(e: Element | null): string {
  if (e?.matches('#mappa .tappa[data-id]')) return `#mappa .tappa[data-id="${e.getAttribute('data-id')}"]`;
  if (!(e instanceof HTMLElement) || !e.closest('#pannello, #filtri')) return '';
  if (e.id) return `#${e.id}`;
  const nome = e.getAttribute('name');
  if (nome) return `#pannello [name="${nome}"]`;
  const dati = ['azione', 'id', 'vista', 'da', 'a', 'valore'].filter((k) => e.dataset[k] !== undefined).map((k) => `[data-${k}="${e.dataset[k]}"]`).join('');
  return dati && `${e.closest('#pannello') ? '#pannello' : '#filtri'} ${dati}`;
}
const rimetti = (dove: string) => { if (dove) (document.querySelector<HTMLElement>(dove) ?? document.querySelector<SVGSVGElement>('#mappa'))?.focus({ preventScroll: true }); };
function senzaPerdereIlFuoco(ridisegna: () => void) {
  const dove = indirizzo(document.activeElement);
  ridisegna();
  if (document.activeElement === document.body) rimetti(dove);
}
const nomeCitta = (id: string) => CITTA.find((c) => c.id === id)!.nome;
const NOMI_TIPO: Record<Tipo, string> = { sosta: 'Area di sosta', officina: 'Officina', magazzino: 'Magazzino', lavaggio: 'Lavaggio' };
const PLURALI: Record<Tipo, string> = { sosta: 'Soste', officina: 'Officine', magazzino: 'Magazzini', lavaggio: 'Lavaggi' };
const km = (v: number) => `${Math.round(v).toLocaleString('it-IT')} km`;
const bollo = (t: Tipo) => `<span class="bollo ${t}" aria-hidden="true">${LETTERE[t]}</span>`;
const firma = (chi: string) => `<span class="chi ${chi.toLowerCase()}" aria-hidden="true">${pulisci(chi.slice(0, 1))}</span>`;
const dataNota = (iso: string) => (iso ? new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`)) : '');

const mappa = creaMappa($<SVGSVGElement>('#mappa'), {
  tocca: (id) => scegli(id),
  senzaMappa: () => {
    const m = $('#senza-mappa');
    m.hidden = false;
    m.innerHTML = '<strong>La mappa non si è caricata.</strong><p>Il viaggio proposto e l’elenco dei punti funzionano lo stesso.</p><p class="bottoni"><button type="button" class="primo" data-azione="elenco">Apri l’elenco</button><button type="button" class="secondo" data-azione="ricarica">Riprova</button></p>';
  },
  vuoto: (p) => {
    if (aggiunta) apriNuovo(inverso(p));
    else scegli('');
  },
});

function calcola() {
  strada = percorso(scelte.da, scelte.a);
  viaggio = strada && pianifica({
    tratta: strada.punti, luoghi: tutti(), partenza: scelte.partenza, giaGuidati: scelte.guidati,
    sorvegliate: scelte.filtri.sorvegliate, docce: scelte.filtri.docce,
  });
}

const doveSosta = (s: Sosta) => s.luogo?.posizione ?? puntoA(strada!.punti, s.km / CURVE);

function disegnaMappa(riquadra = false) {
  mappa.mostra({
    luoghi: filtra(tutti(), scelte.filtri),
    tratta: strada?.punti ?? [],
    citta: strada?.citta ?? [],
    soste: (viaggio?.soste ?? []).filter((s) => !s.prima).map((s, i) => ({ n: i + 1, luogo: s.luogo, dove: doveSosta(s), tipo: s.tipo })),
    scelto,
    camion,
  }, riquadra);
}

// ---------- pannello ----------

const servizi = (l: Luogo) => l.servizi.map((s) => `<li class="${s}">${s === 'sorvegliato' ? 'sorvegliata' : s}</li>`).join('');

/** La risposta alla domanda del titolo. */
function risposta() {
  if (!strada || !viaggio) return '<div class="risposta"><p class="r-sopra">Partenza e arrivo coincidono.</p><p class="r-nome">Scegli dove andare.</p></div>';
  const notte = viaggio.soste.find((s) => s.tipo === 'notte');
  const prima = viaggio.soste.find((s) => s.prima);
  const avanti = prima ? `<p class="r-avviso">${prima.tipo === 'notte' ? 'Le ore di oggi sono finite: riposa prima di partire.' : 'Fai la pausa prima di metterti in strada.'}</p>` : '';
  if (!notte) {
    return `<div class="risposta">${avanti}<p class="r-sopra">Stanotte dormi a destinazione</p><p class="r-nome">${nomeCitta(scelte.a)}</p><p class="r-dati"><span>arrivo <b>${ora(viaggio.arrivo)}</b></span><span>${km(viaggio.km)}</span></p></div>`;
  }
  if (notte.prima) return `<div class="risposta">${avanti}<p class="r-sopra">Stanotte resti dove sei</p><p class="r-nome">${nomeCitta(scelte.da)}</p><p class="r-dati"><span>si riparte <b>${giorno(notte.ripartenza)} ${ora(notte.ripartenza)}</b></span></p></div>`;
  const l = notte.luogo;
  return `<div class="risposta${l ? '' : ' vuota'}">${avanti}
    <p class="r-sopra">${l ? 'Stanotte ti fermi a' : 'Per stanotte'}</p>
    ${l ? `<p class="r-nome"><button type="button" data-azione="scegli" data-id="${l.id}">${pulisci(l.nome)}</button></p>` : `<p class="r-nome">Qui non c’è ancora un punto</p>`}
    <p class="r-dati"><span>arrivo <b>${ora(notte.arrivo)}</b> ${giorno(notte.arrivo)}</span><span>km <b>${Math.round(notte.km)}</b></span><span>${durata(notte.guidati)} di guida dall’ultima sosta</span></p>
    ${l ? `<ul class="servizi">${servizi(l)}</ul>` : '<p class="r-avviso">Se ne conosci uno prima di quel chilometro, aggiungilo dalla scheda «Punti».</p>'}
  </div>`;
}

/** La giornata come sul disco del tachigrafo, stesa: guida, pausa, riposo. */
function nastro(v: Viaggio) {
  const pezzi: [string, number][] = [];
  let t = v.partenza;
  for (const s of v.soste) {
    if (s.arrivo > t) pezzi.push(['guida', s.arrivo - t]);
    pezzi.push([s.tipo, s.ripartenza - s.arrivo]);
    t = s.ripartenza;
  }
  pezzi.push(['guida', v.arrivo - t]);
  return `<div class="nastro"><div role="img" aria-label="${durata(v.guida)} di guida, ${v.soste.length} soste">${pezzi.map(([c, m]) => `<i class="${c}" style="flex-grow:${m}"></i>`).join('')}</div>
    <p><span class="k guida">guida</span><span class="k pausa">pausa</span><span class="k notte">riposo</span></p></div>`;
}

function itinerario(v: Viaggio) {
  let n = 0;
  const riga = (classe: string, segno: string, titolo: string, sotto: string, quando: number, id = '') => {
    const dentro = `<span class="segno">${segno}</span><span class="t"><strong>${titolo}</strong><span>${sotto}</span></span><span class="q"><b>${ora(quando)}</b><span>${giorno(quando)}</span></span>`;
    return `<li class="${classe}">${id ? `<button type="button" data-azione="scegli" data-id="${id}">${dentro}</button>` : `<div>${dentro}</div>`}</li>`;
  };
  return `<ol class="itinerario">
    ${riga('capo', '', nomeCitta(scelte.da), `partenza · ${scelte.guidati ? `${durata(scelte.guidati)} già guidate` : 'a riposo'}`, v.partenza)}
    ${v.soste.map((s) => {
      const che = s.tipo === 'notte' ? `riposo ${durata(REGOLE.riposo)}` : `pausa ${durata(REGOLE.pausa)}`;
      if (s.prima) return riga(`${s.tipo} qui`, '', s.tipo === 'notte' ? 'Riposo prima di partire' : 'Pausa prima di partire', che, s.arrivo);
      n++;
      return riga(`${s.tipo}${s.luogo ? '' : ' manca'}`, String(n), s.luogo ? pulisci(s.luogo.nome) : `Nessun punto segnato entro il km ${Math.round(s.km)}`, `${che} · km ${Math.round(s.km)}`, s.arrivo, s.luogo?.id);
    }).join('')}
    ${riga('capo', '', nomeCitta(scelte.a), `arrivo · ${km(v.km)}`, v.arrivo)}
  </ol>`;
}

const opzioni = (scelta: string) => [...CITTA].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((c) => `<option value="${c.id}"${c.id === scelta ? ' selected' : ''}>${c.nome}</option>`).join('');

function vistaViaggio() {
  return `<div id="risposta" aria-live="polite">${risposta()}</div>
  <form class="viaggio" aria-label="Il viaggio">
    <label><span>Da</span><select name="da">${opzioni(scelte.da)}</select></label>
    <button type="button" class="inverti" data-azione="inverti" aria-label="Scambia partenza e arrivo">⇄</button>
    <label><span>A</span><select name="a">${opzioni(scelte.a)}</select></label>
    <label class="ore"><span>Oggi hai già guidato <output>${scelte.guidati ? durata(scelte.guidati) : 'niente'}</output></span><input type="range" name="guidati" min="0" max="540" step="30" value="${scelte.guidati}"></label>
    <label class="parto"><span>Parto alle</span><select name="partenza">${Array.from({ length: 36 }, (_, i) => 240 + i * 30).map((m) => `<option value="${m}"${m === scelte.partenza ? ' selected' : ''}>${ora(m)}</option>`).join('')}</select></label>
  </form>
  <p class="esempi">Prova: ${ESEMPI.map(([a, b]) => `<button type="button" data-azione="esempio" data-da="${a}" data-a="${b}">da ${nomeCitta(a)} a ${nomeCitta(b)}</button>`).join('')}</p>
  <div id="esito">${esito()}</div>
  <p class="regole">Regole <strong>semplificate</strong>: pausa di ${durata(REGOLE.pausa)} entro ${durata(REGOLE.blocco)} di guida, ${durata(REGOLE.giorno)} al giorno, ${durata(REGOLE.riposo)} di riposo, ${REGOLE.kmOra} km/h. Non è uno strumento per rispettare la legge.</p>`;
}

const esito = () => `${viaggio ? `<button type="button" class="parti" data-azione="parti">${animazione ? 'Ferma il camion' : 'Guarda il viaggio'}</button>${nastro(viaggio)}${itinerario(viaggio)}` : ''}`;

function elencoPunti() {
  const q = cerca.trim().toLowerCase();
  const scelti = filtra(tutti(), scelte.filtri).filter((l) => !q || `${l.nome} ${l.nota} ${l.da}`.toLowerCase().includes(q))
    .sort((a, b) => Number(!!b.mio) - Number(!!a.mio) || b.il.localeCompare(a.il));
  if (!scelti.length) return '<p class="vuoto">Nessun punto con questi filtri.</p>';
  return `<p class="quanti">${scelti.length} punti, dal più recente</p><ul class="elenco">${scelti.map((l) => `<li><button type="button" data-azione="scegli" data-id="${l.id}">${bollo(l.tipo)}<span class="t"><strong>${pulisci(l.nome)}</strong><span>${l.servizi.includes('sorvegliato') ? 'Sorvegliata · ' : ''}${l.posti ? `${l.posti} stalli · ` : ''}${l.mio ? 'aggiunto da te' : `${l.da}, ${dataNota(l.il)}`}</span></span></button></li>`).join('')}</ul>`;
}

const vistaPunti = () => `<div class="punti-testa"><label><span class="solo-lettore">Cerca fra i punti</span><input type="search" id="cerca" placeholder="Cerca un punto o una nota" value="${pulisci(cerca)}"></label>
  <button type="button" class="primo" data-azione="aggiungi">+ Aggiungi un punto</button></div>
  <div id="elenco">${elencoPunti()}</div>
  <p class="regole">I punti di partenza sono <strong>inventati</strong>. Quelli che aggiungi restano solo in questo browser.</p>`;

const disegnaPannello = () => senzaPerdereIlFuoco(riempiPannello);
function riempiPannello() {
  $('#pannello').innerHTML = `<div class="linguette" role="group" aria-label="Sezioni">
    <button type="button" data-azione="vista" data-vista="viaggio" aria-pressed="${vistaPannello === 'viaggio'}">Il viaggio</button>
    <button type="button" data-azione="vista" data-vista="punti" aria-pressed="${vistaPannello === 'punti'}">Punti <span>${tutti().length}</span></button>
  </div>${vistaPannello === 'viaggio' ? vistaViaggio() : vistaPunti()}
  <p class="vuoi">Vuoi la mappa del tuo lavoro? <a href="https://mp-software.org">mp-software.org</a></p>`;
}

function disegnaFiltri() {
  const f = scelte.filtri;
  const chip = (attivo: boolean, azione: string, valore: string, testo: string) => `<button type="button" data-azione="${azione}" data-valore="${valore}" aria-pressed="${attivo}">${testo}</button>`;
  $('#filtri').innerHTML = TIPI.map((t) => chip(f.tipi.includes(t), 'tipo', t, `${bollo(t)}${PLURALI[t]}`)).join('') +
    chip(f.sorvegliate, 'servizio', 'sorvegliate', 'Solo sorvegliate') + chip(f.docce, 'servizio', 'docce', 'Con docce');
}

function disegnaScheda() {
  const box = $('#scheda');
  const l = tutti().find((x) => x.id === scelto);
  box.hidden = !l;
  if (!l) return;
  box.setAttribute('aria-label', `Scheda: ${l.nome}`);
  box.innerHTML = `<div class="s-testa">${bollo(l.tipo)}<p><span>${NOMI_TIPO[l.tipo]}</span><strong>${pulisci(l.nome)}</strong></p><button type="button" data-azione="chiudi-scheda" aria-label="Chiudi la scheda">×</button></div>
    ${l.servizi.length ? `<ul class="servizi">${servizi(l)}</ul>` : ''}
    ${l.posti ? `<p class="stalli"><b>${l.posti}</b> stalli per mezzi pesanti</p>` : ''}
    ${l.nota ? `<p class="s-nota">${pulisci(l.nota)}</p>` : ''}
    <p class="s-firma">${firma(l.da)}${l.mio ? 'Aggiunto da te' : `Segnato da ${pulisci(l.da)}`}${l.il ? `, ${dataNota(l.il)}` : ''}</p>
    ${l.mio ? `<button type="button" class="togli" data-azione="togli" data-id="${l.id}">Togli questo punto</button>` : ''}`;
}

/** Da dove si è aperta la scheda: lì torna il fuoco quando si chiude. */
let daDove = '';
function scegli(id: string) {
  if (id && !scelto) daDove = indirizzo(document.activeElement) || '#mappa';
  const eraDentro = $('#scheda').contains(document.activeElement);
  scelto = id;
  disegnaScheda();
  const l = tutti().find((x) => x.id === id);
  if (l) mappa.vai(l.posizione);
  disegnaMappa();
  if (l && window.innerWidth < 900) $('.carta').scrollIntoView({ block: 'start', behavior: scorrimento() });
  if (l) $('#scheda').focus({ preventScroll: true });
  else if (eraDentro) rimetti(daDove);
}

/** Cambia il viaggio e ridisegna tutto tranne il modulo (per non perdere il cursore). */
function cambiato(riquadra = true, modulo = false) {
  ferma();
  scrivi(CHIAVI.scelte, JSON.stringify(scelte));
  calcola();
  if (modulo || vistaPannello === 'punti') disegnaPannello();
  else senzaPerdereIlFuoco(() => {
    $('#risposta').innerHTML = risposta();
    $('#esito').innerHTML = esito();
  });
  disegnaMappa(riquadra);
}

// ---------- il camion ----------

const ridisegnaEsito = () => senzaPerdereIlFuoco(() => ($('#esito').innerHTML = esito()));

function ferma() {
  if (!animazione) return;
  cancelAnimationFrame(animazione);
  animazione = 0;
  camion = null;
}

/** Il camion percorre la tratta; a ogni sosta si ferma un momento. */
function parti() {
  if (animazione) { ferma(); disegnaMappa(); ridisegnaEsito(); return; }
  const v = viaggio!;
  const totale = v.km / CURVE;
  const fermate = [...v.soste.filter((s) => !s.prima).map((s) => s.km / CURVE), totale];
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fatto = 0;
  let meta = 0;
  let attesa = 0;
  let ultimo = 0;
  const passo = (adesso: number) => {
    const dt = ultimo ? Math.min(50, adesso - ultimo) : 16;
    ultimo = adesso;
    if (attesa > 0) attesa -= dt;
    else {
      fatto = calmo ? fermate[meta]! : Math.min(fermate[meta]!, fatto + (totale / 9000) * dt);
      if (fatto >= fermate[meta]!) {
        attesa = calmo ? 1400 : 900;
        meta++;
      }
    }
    camion = puntoA(strada!.punti, fatto);
    disegnaMappa();
    if (meta < fermate.length || attesa > 0) animazione = requestAnimationFrame(passo);
    else { animazione = 0; ridisegnaEsito(); }
  };
  animazione = requestAnimationFrame(passo);
  $('.parti').textContent = 'Ferma il camion';
  if (window.innerWidth < 900) $('.carta').scrollIntoView({ block: 'start', behavior: scorrimento() });
}

// ---------- punto nuovo ----------

function modoAggiunta(attivo: boolean) {
  aggiunta = attivo;
  const m = $('#mirino');
  m.hidden = !attivo;
  m.innerHTML = attivo ? '<span>Tocca la mappa dove si trova</span> <button type="button" data-azione="centro">Usa il centro</button> <button type="button" data-azione="annulla-aggiunta">Annulla</button>' : '';
  $('.carta').classList.toggle('aggiunta', attivo);
}

let posizioneNuova: Punto = [10, 49];
function apriNuovo(p: Punto) {
  posizioneNuova = p;
  modoAggiunta(false);
  const d = $<HTMLDialogElement>('#nuovo');
  d.innerHTML = `<form method="dialog"><h2 id="nuovo-titolo">Un punto nuovo</h2>
    <label><span>Nome</span><input name="nome" maxlength="60" required autocomplete="off" placeholder="Piazzale dietro il deposito"></label>
    <label><span>Tipo</span><select name="tipo">${TIPI.map((t) => `<option value="${t}">${NOMI_TIPO[t]}</option>`).join('')}</select></label>
    <fieldset><legend>Cosa c’è</legend>${SERVIZI.map((s) => `<label class="spunta"><input type="checkbox" name="servizi" value="${s}"> ${s}</label>`).join('')}</fieldset>
    <label><span>Nota per chi arriva dopo</span><textarea name="nota" maxlength="240" rows="3"></textarea></label>
    <p class="errore" role="alert"></p>
    <div class="bottoni"><button type="button" class="secondo" data-azione="chiudi">Annulla</button><button type="submit" class="primo">Salva il punto</button></div></form>`;
  d.showModal();
}

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const modulo = e.target as HTMLFormElement;
  if (!modulo.closest('#nuovo')) return;
  const f = new FormData(modulo);
  try {
    const numero = 1 + miei.reduce((m, l) => Math.max(m, Number(l.id.slice(4))), 0);
    const l = nuovoLuogo({ nome: f.get('nome'), tipo: f.get('tipo'), posizione: posizioneNuova, servizi: f.getAll('servizi'), nota: f.get('nota'), da: scelte.chi }, OGGI, numero);
    miei = [...miei, l];
    scrivi(CHIAVI.miei, JSON.stringify(miei));
    // il punto appena salvato deve vedersi, anche se un filtro lo nasconderebbe
    scelte.filtri = { sorvegliate: false, docce: false, tipi: [...new Set([...scelte.filtri.tipi, l.tipo])] };
    $<HTMLDialogElement>('#nuovo').close();
    disegnaFiltri();
    cambiato(false, true);
    daDove = '#pannello [data-azione="aggiungi"]';
    scelto = '';
    scegli(l.id);
    daDove = '#pannello [data-azione="aggiungi"]';
    diAvviso(`Salvato: ${l.nome}.`);
  } catch (errore) {
    $('.errore', modulo).textContent = (errore as Error).message;
  }
});

let timer = 0;
function diAvviso(testo: string) {
  $('#avviso').innerHTML = `<p>${pulisci(testo)}</p>`;
  clearTimeout(timer);
  timer = window.setTimeout(() => ($('#avviso').innerHTML = ''), 5000);
}

// ---------- azioni ----------

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-azione]');
  if (!b) return;
  const { azione, id = '', valore = '' } = b.dataset;
  if (azione === 'scegli') scegli(id);
  else if (azione === 'chiudi-scheda') scegli('');
  else if (azione === 'piu') mappa.zoom(1.5);
  else if (azione === 'meno') mappa.zoom(1 / 1.5);
  else if (azione === 'tutta') mappa.inquadra();
  else if (azione === 'parti') parti();
  else if (azione === 'vista') {
    vistaPannello = b.dataset.vista as typeof vistaPannello;
    disegnaPannello();
    $(`[data-vista="${vistaPannello}"]`).focus();
  } else if (azione === 'inverti') { [scelte.da, scelte.a] = [scelte.a, scelte.da]; cambiato(true, true); }
  else if (azione === 'esempio') { scelte.da = b.dataset.da!; scelte.a = b.dataset.a!; cambiato(true, true); }
  else if (azione === 'tipo' || azione === 'servizio') {
    const f = scelte.filtri;
    if (azione === 'tipo') f.tipi = f.tipi.includes(valore as Tipo) ? f.tipi.filter((t) => t !== valore) : [...f.tipi, valore as Tipo];
    else f[valore as 'docce' | 'sorvegliate'] = !f[valore as 'docce' | 'sorvegliate'];
    disegnaFiltri();
    $(`#filtri [data-valore="${valore}"]`).focus({ preventScroll: true });
    cambiato(false);
  } else if (azione === 'aggiungi') {
    modoAggiunta(true);
    $('.carta').scrollIntoView({ block: 'start' });
    $('#mirino [data-azione="centro"]').focus({ preventScroll: true });
  } else if (azione === 'centro') apriNuovo(inverso(mappa.centro()));
  else if (azione === 'annulla-aggiunta') { modoAggiunta(false); rimetti('#pannello [data-azione="aggiungi"]'); }
  else if (azione === 'chiudi') { $<HTMLDialogElement>('#nuovo').close(); rimetti('#pannello [data-azione="aggiungi"]'); }
  else if (azione === 'elenco' || azione === 'ricarica') {
    if (azione === 'ricarica') return location.reload();
    vistaPannello = 'punti';
    disegnaPannello();
    $('#pannello').scrollIntoView({ block: 'start', behavior: scorrimento() });
    $('#cerca').focus({ preventScroll: true });
  }
  else if (azione === 'togli') {
    miei = miei.filter((l) => l.id !== id);
    scrivi(CHIAVI.miei, JSON.stringify(miei));
    scelto = '';
    disegnaScheda();
    cambiato(false, true);
    rimetti(vistaPannello === 'punti' ? '#cerca' : '#mappa');
    diAvviso('Punto tolto.');
  }
});

document.addEventListener('input', (e) => {
  const campo = e.target as HTMLInputElement;
  if (campo.id === 'cerca') {
    cerca = campo.value;
    $('#elenco').innerHTML = elencoPunti();
  } else if (campo.name === 'guidati' || campo.name === 'partenza' || campo.name === 'da' || campo.name === 'a') {
    if (campo.name === 'guidati' || campo.name === 'partenza') scelte[campo.name] = Number(campo.value);
    else scelte[campo.name] = campo.value;
    if (campo.name === 'guidati') $('.ore output').textContent = scelte.guidati ? durata(scelte.guidati) : 'niente';
    cambiato(campo.name === 'da' || campo.name === 'a');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($<HTMLDialogElement>('#nuovo').open) return;
  if (aggiunta) { modoAggiunta(false); rimetti('#pannello [data-azione="aggiungi"]'); }
  else if (scelto) { scegli(''); rimetti(daDove); }
});

// ---------- tema ----------

const scuro = window.matchMedia('(prefers-color-scheme: dark)');
const temaAttuale = () => document.documentElement.dataset.tema ?? (scuro.matches ? 'notte' : 'giorno');
function scriviTema() {
  const t = temaAttuale();
  $('#tema span').textContent = t === 'notte' ? 'Passa al giorno' : 'Passa alla notte';
  $('#tema').dataset.ora = t;
}
$('#tema').addEventListener('click', () => {
  const t = temaAttuale() === 'notte' ? 'giorno' : 'notte';
  document.documentElement.dataset.tema = t;
  scrivi(CHIAVI.tema, t);
  scriviTema();
});
scuro.addEventListener('change', scriviTema);

scriviTema();
calcola();
disegnaFiltri();
disegnaPannello();
disegnaMappa(true);
