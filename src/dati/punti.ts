// Punti INVENTATI, di esempio: nomi di fantasia, posti verosimili lungo le strade.
// Non descrivono nessuna area, officina o magazzino veri.
import { distanzaDallaTratta, lunghezze, puntoA } from '../geo.js';
import type { Luogo, Servizio, Tipo } from '../luoghi.js';
import type { Punto } from '../proiezione.js';
import { CITTA, CURVE, TRATTI } from '../strade.js';

/** Il «oggi» degli esempi: giovedì 26 novembre 2026. */
export const OGGI = '2026-11-26';

/** [tratto, frazione, fuori strada in km, nome, tipo, servizi S D R G, stalli, chi, quando, nota] */
type Riga = [string, number, number, string, Tipo, string, number, 'Sandro' | 'Katia', string, string];

// prettier-ignore
const RIGHE: Riga[] = [
  ['rot-col', .55, 2, 'Area di sosta del mulino a vento', 'sosta', 'SDRG', 90, 'Sandro', '2026-11-18', 'Sbarra con biglietto, custode tutta la notte. Docce pulite al piano di sopra.'],
  ['col-fra', .5, -1, 'Piazzale delle querce', 'sosta', 'DR', 45, 'Katia', '2026-10-07', 'Si riempie presto: dopo le 18 non si trova più un buco.'],
  ['fra-nor', .5, 1, 'Area di sosta del vigneto', 'sosta', 'SDR', 60, 'Sandro', '2026-09-22', 'Recintata e illuminata. Il ristorante chiude alle 22.'],
  ['nor-mon', .45, -2, 'Sosta dei tre abeti', 'sosta', 'DRG', 38, 'Katia', '2026-11-05', ''],
  ['mon-inn', .55, 1, 'Area di sosta della valle stretta', 'sosta', 'SRG', 30, 'Sandro', '2026-11-12', 'Ultima prima della salita. Catene: controllarle qui, non sul passo.'],
  ['bre-ver', .42, -1, 'Piazzale del ponte alto', 'sosta', 'SDR', 55, 'Katia', '2026-11-23', 'Telecamere e sbarra. Lato fiume più tranquillo.'],
  ['ver-mil', .5, 2, 'Area di sosta dei pioppi', 'sosta', 'SDRG', 80, 'Sandro', '2026-11-03', 'Custodia a pagamento, ma si dorme davvero.'],
  ['ver-bol', .5, -1, 'Sosta della cascina rossa', 'sosta', 'DR', 26, 'Katia', '2026-08-19', ''],
  ['mil-bol', .5, 1, 'Area di sosta del canale', 'sosta', 'RG', 34, 'Sandro', '2026-07-02', 'Niente docce. Gasolio anche di notte.'],
  ['bol-rom', .4, 2, 'Area di sosta dell’oliveto', 'sosta', 'SDRG', 70, 'Sandro', '2026-10-14', 'Docce a gettone, i gettoni alla cassa del bar.'],
  ['bol-rom', .8, -1, 'Sosta del casale', 'sosta', 'DR', 32, 'Katia', '2026-04-28', ''],
  ['rom-nap', .5, 1, 'Piazzale della collina', 'sosta', 'SR', 40, 'Sandro', '2026-05-12', 'Guardiano fino alle 6.'],
  ['bol-bri', .25, -2, 'Area di sosta della riviera', 'sosta', 'SDR', 48, 'Katia', '2026-09-08', 'D’estate piena di camper, arrivare prima delle 19.'],
  ['bol-bri', .55, 2, 'Sosta del faro', 'sosta', 'DRG', 36, 'Katia', '2026-09-09', ''],
  ['bol-bri', .8, -1, 'Piazzale del grano', 'sosta', 'SRG', 42, 'Sandro', '2026-10-28', 'Sorvegliata solo di notte.'],
  ['bas-mil', .5, 1, 'Area di sosta della galleria', 'sosta', 'SDR', 58, 'Sandro', '2026-03-11', 'Con la neve ci si ferma qui e si aspetta.'],
  ['mtp-mil', .25, -1, 'Piazzale della lavanda', 'sosta', 'DR', 30, 'Katia', '2026-06-04', ''],
  ['mtp-mil', .55, 1, 'Sosta dei limoni', 'sosta', 'SDR', 44, 'Sandro', '2026-07-21', 'Spazi stretti per i bilici: entrare dal secondo varco.'],
  ['mtp-mil', .82, -1, 'Area di sosta dei due ponti', 'sosta', 'RG', 28, 'Katia', '2026-10-20', ''],
  ['bar-mtp', .5, 2, 'Sosta della laguna', 'sosta', 'SDRG', 66, 'Sandro', '2026-11-10', 'Sorvegliata, con lavanderia. Vento forte: occhio ai portelloni.'],
  ['val-bar', .5, -1, 'Area di sosta degli aranci', 'sosta', 'SDR', 52, 'Katia', '2026-05-26', ''],
  ['zar-bar', .45, 1, 'Piazzale del mandorlo', 'sosta', 'DRG', 40, 'Sandro', '2026-02-17', ''],
  ['mad-zar', .5, -1, 'Area di sosta dell’altopiano', 'sosta', 'SRG', 75, 'Katia', '2026-04-09', 'Nel mezzo del nulla ma ben illuminata.'],
  ['lis-mad', .2, 1, 'Area di sosta del sughero', 'sosta', 'DRG', 35, 'Katia', '2026-10-01', ''],
  ['lis-mad', .46, -1, 'Piazzale della frontiera vecchia', 'sosta', 'SDRG', 85, 'Katia', '2026-10-02', 'Buona per la notte, custode gentile.'],
  ['lis-mad', .75, 2, 'Sosta del castello', 'sosta', 'SR', 30, 'Sandro', '2026-08-06', ''],
  ['sev-mad', .3, -1, 'Area di sosta degli ulivi', 'sosta', 'SDR', 46, 'Katia', '2026-07-09', ''],
  ['mad-bil', .5, -2, 'Piazzale della nebbia', 'sosta', 'SDR', 50, 'Sandro', '2026-01-27', 'In inverno visibilità zero la mattina presto.'],
  ['bil-bor', .5, 1, 'Area di sosta dei pini marittimi', 'sosta', 'SDRG', 72, 'Katia', '2026-11-16', 'Recinto e sbarra. Docce calde, coda la sera.'],
  ['bor-par', .25, -1, 'Sosta del girasole', 'sosta', 'DR', 32, 'Sandro', '2026-09-29', ''],
  ['bor-par', .52, 1, 'Area di sosta del fiume lungo', 'sosta', 'SDRG', 95, 'Katia', '2026-10-30', 'Grande, si trova posto anche tardi.'],
  ['lio-par', .25, 1, 'Sosta delle vigne alte', 'sosta', 'SDR', 55, 'Katia', '2026-08-27', ''],
  ['lio-par', .55, -1, 'Area di sosta del bosco', 'sosta', 'DRG', 48, 'Sandro', '2026-09-17', ''],
  ['lio-par', .8, 1, 'Piazzale della pianura', 'sosta', 'SDRG', 64, 'Katia', '2026-11-19', 'Custodita. Il bar apre alle 4.'],
  ['lio-tor', .5, -1, 'Area di sosta del traforo', 'sosta', 'SRG', 36, 'Sandro', '2026-11-20', 'Attesa per i controlli: partire con margine.'],
  ['lio-bas', .72, -1, 'Area di sosta del fontanile', 'sosta', 'SDR', 44, 'Sandro', '2026-06-09', ''],
  ['mtp-lio', .5, 1, 'Piazzale del maestrale', 'sosta', 'SDRG', 78, 'Katia', '2026-07-30', 'Con il vento non aprire il telone qui.'],
  ['bas-fra', .35, -1, 'Area di sosta della foresta', 'sosta', 'DRG', 58, 'Sandro', '2026-10-05', ''],
  ['bas-fra', .76, 1, 'Sosta dei meli', 'sosta', 'SDR', 34, 'Katia', '2026-10-06', ''],
  ['bru-rot', .5, -1, 'Piazzale della chiatta', 'sosta', 'SDG', 50, 'Katia', '2026-09-03', ''],
  ['col-amb', .35, -1, 'Area di sosta della brughiera', 'sosta', 'SDRG', 68, 'Katia', '2026-11-09', 'Recintata. Ottima la zuppa al ristorante.'],
  ['amb-cop', .35, 2, 'Sosta del ponte sul mare', 'sosta', 'SDR', 40, 'Katia', '2026-06-18', ''],
  ['fra-ber', .32, 1, 'Sosta del colle ventoso', 'sosta', 'SDR', 52, 'Sandro', '2026-07-15', ''],
  ['fra-ber', .7, -1, 'Area di sosta dei laghetti', 'sosta', 'SDRG', 74, 'Katia', '2026-07-16', ''],
  ['ber-var', .22, 1, 'Piazzale delle betulle', 'sosta', 'DRG', 46, 'Sandro', '2026-09-24', ''],
  ['ber-var', .52, -1, 'Area di sosta del mercato vecchio', 'sosta', 'SDRG', 88, 'Katia', '2026-10-22', 'Custodia seria, controllano i documenti all’ingresso.'],
  ['mon-vie', .35, -1, 'Area di sosta del lago', 'sosta', 'SDR', 49, 'Katia', '2026-08-04', ''],
  ['mon-vie', .72, 1, 'Sosta dei frutteti', 'sosta', 'DRG', 31, 'Sandro', '2026-05-19', ''],
  ['vie-bud', .5, -1, 'Piazzale della dogana antica', 'sosta', 'SDRG', 66, 'Sandro', '2026-11-04', ''],
  ['bud-buc', .42, -1, 'Area di sosta dei carri', 'sosta', 'SDR', 39, 'Sandro', '2026-03-05', 'Illuminata, recinzione nuova.'],
  ['bud-buc', .84, -1, 'Area di sosta della fonte', 'sosta', 'SDR', 53, 'Sandro', '2026-07-24', ''],
  ['bel-sof', .5, 1, 'Sosta delle pecore', 'sosta', 'SR', 36, 'Katia', '2026-09-01', ''],
  ['zag-bel', .35, -1, 'Area di sosta del fienile', 'sosta', 'DRG', 40, 'Sandro', '2026-08-25', ''],
  ['ver-lub', .5, 1, 'Area di sosta del confine orientale', 'sosta', 'SDRG', 62, 'Katia', '2026-11-25', 'Aperta di nuovo dopo i lavori: posto garantito la sera.'],

  // le tre tratte di esempio, più fitte
  ['fra-nor', .8, 1, 'Sosta della torre antica', 'sosta', 'SDRG', 58, 'Katia', '2026-11-21', 'Custode di notte, ingresso con sbarra.'],
  ['rot-col', .24, -1, 'Area di sosta delle chiatte lente', 'sosta', 'SDR', 56, 'Katia', '2026-10-09', ''],
  ['bre-ver', .8, 1, 'Sosta delle vigne basse', 'sosta', 'SDRG', 48, 'Sandro', '2026-11-24', 'Ultima comoda prima della pianura.'],
  ['ber-pra', .17, -1, 'Area di sosta dei pini neri', 'sosta', 'SDR', 57, 'Katia', '2026-09-25', ''],
  ['ber-pra', .6, 1, 'Piazzale della collina di sabbia', 'sosta', 'DRG', 34, 'Sandro', '2026-05-06', ''],
  ['nor-pra', .68, -1, 'Sosta del birrificio chiuso', 'sosta', 'SR', 29, 'Katia', '2026-04-14', 'Il nome è rimasto, la birra no.'],
  ['nor-pra', .22, 1, 'Area di sosta dei covoni', 'sosta', 'SDRG', 61, 'Sandro', '2026-08-07', ''],
  ['bol-bri', .11, -1, 'Area di sosta della salina', 'sosta', 'SDRG', 54, 'Sandro', '2026-09-11', ''],
  ['bol-bri', .93, 1, 'Sosta dei trulli', 'sosta', 'SDR', 38, 'Katia', '2026-10-29', ''],
  ['lis-mad', .09, -1, 'Area di sosta del grande fiume', 'sosta', 'SDRG', 77, 'Sandro', '2026-11-06', 'Recintata, custode anche la domenica.'],
  ['mad-zar', .07, 1, 'Piazzale dello scalo', 'sosta', 'DRG', 43, 'Katia', '2026-07-03', ''],
  ['mad-zar', .94, -1, 'Sosta del canale imperiale', 'sosta', 'SDR', 51, 'Sandro', '2026-06-08', ''],
  ['bar-mtp', .06, 1, 'Area di sosta della scogliera', 'sosta', 'SRG', 46, 'Katia', '2026-03-19', ''],
  ['mtp-mil', .13, 1, 'Sosta del mistral', 'sosta', 'SDRG', 59, 'Katia', '2026-07-31', ''],
  ['mtp-mil', .93, -1, 'Piazzale delle cascine', 'sosta', 'SDR', 39, 'Sandro', '2026-11-13', ''],

  ['rot-ams', .3, 3, 'Officina Due Chiavi', 'officina', '', 0, 'Sandro', '2026-03-18', 'Freni e rimorchi. Rispondono anche di domenica.'],
  ['nor-mon', .8, -3, 'Officina del viale lungo', 'officina', '', 0, 'Katia', '2026-05-07', 'Gomme in un’ora.'],
  ['bre-ver', .9, 2, 'Officina Mezzaluna', 'officina', '', 0, 'Sandro', '2026-10-13', 'Elettrauto bravo sui frigoriferi.'],
  ['mil-bol', .8, -3, 'Officina dello scalo merci', 'officina', '', 0, 'Katia', '2026-02-10', ''],
  ['lio-par', .06, 3, 'Officina Ruota Ferma', 'officina', '', 0, 'Sandro', '2026-09-10', 'Carro attrezzi proprio, anche di notte.'],
  ['mad-zar', .1, -2, 'Officina del cerchione', 'officina', '', 0, 'Katia', '2026-04-23', ''],
  ['ber-var', .95, 2, 'Officina Nord Levante', 'officina', '', 0, 'Sandro', '2026-10-21', 'Parlano italiano.'],
  ['vie-lub', .5, -2, 'Officina del passo basso', 'officina', '', 0, 'Katia', '2026-08-13', ''],
  ['bud-bel', .5, 2, 'Officina Tre Bulloni', 'officina', '', 0, 'Sandro', '2026-06-02', ''],
  ['bol-rom', .06, -3, 'Officina della rotaia', 'officina', '', 0, 'Katia', '2026-11-02', ''],
  ['bru-rot', .92, 2, 'Magazzino Molo Quattro', 'magazzino', '', 0, 'Sandro', '2026-11-11', 'Si scarica dalle 6 alle 14. Presentarsi in portineria con il riferimento.'],
  ['ver-mil', .12, -3, 'Deposito dei gelsi', 'magazzino', '', 0, 'Katia', '2026-10-27', 'Ribalta 7 e 8 per i frigo. Chiude mezz’ora per pranzo.'],
  ['bar-mtp', .04, 3, 'Magazzino La Banchina', 'magazzino', '', 0, 'Sandro', '2026-07-07', ''],
  ['amb-ber', .06, -2, 'Deposito Isola Lunga', 'magazzino', '', 0, 'Katia', '2026-05-14', 'Attesa lunga il lunedì.'],
  ['nap-bri', .9, 3, 'Magazzino del tratturo', 'magazzino', '', 0, 'Sandro', '2026-09-15', ''],
  ['pra-var', .5, -2, 'Deposito Campo Largo', 'magazzino', '', 0, 'Katia', '2026-03-03', ''],
  ['rot-col', .15, -3, 'Lavaggio Acqua Chiara', 'lavaggio', '', 0, 'Sandro', '2026-06-11', 'Fanno anche l’interno cisterna.'],
  ['ver-bol', .15, 2, 'Lavaggio della roggia', 'lavaggio', '', 0, 'Katia', '2026-11-17', 'Rilascia l’attestato di lavaggio per i carichi alimentari.'],
  ['mad-val', .9, -2, 'Lavaggio del porto secco', 'lavaggio', '', 0, 'Sandro', '2026-04-02', ''],
  ['mtp-lio', .15, 2, 'Lavaggio delle schiume', 'lavaggio', '', 0, 'Katia', '2026-08-18', ''],
];

const SIGLE: Record<string, Servizio> = { S: 'sorvegliato', D: 'docce', R: 'ristoro', G: 'gasolio' };

function lungoIlTratto(nome: string, frazione: number, fuori: number): Punto {
  const [da, a] = nome.split('-');
  const tratto = TRATTI.find((t) => (t[0] === da && t[1] === a) || (t[0] === a && t[1] === da));
  if (!tratto) throw new Error(`tratto sconosciuto: ${nome}`);
  const citta = (id: string) => CITTA.find((c) => c.id === id)!.p;
  const linea = [citta(tratto[0]), ...(tratto[2] ?? []), citta(tratto[1])];
  const lungo = lunghezze(linea).at(-1)!;
  const [lon, lat] = puntoA(linea, lungo * (tratto[0] === da ? frazione : 1 - frazione));
  const arrotonda = (v: number) => Math.round(v * 1000) / 1000;
  return [arrotonda(lon), arrotonda(lat + fuori / 111)];
}

const SCRITTI: Luogo[] = RIGHE.map(([tratto, f, fuori, nome, tipo, servizi, posti, da, il, nota], i) => ({
  id: `p${i + 1}`,
  nome,
  tipo,
  posizione: lungoIlTratto(tratto, f, fuori),
  servizi: [...servizi].map((s) => SIGLE[s]!),
  posti,
  nota,
  da,
  il,
}));

// Il resto della rete: dove fra due soste scritte a mano resterebbe troppa strada vuota, se ne
// aggiungono altre. Sempre le stesse a ogni apertura: niente numeri a caso.
const POSTI = ['delle acacie', 'dei tigli', 'del pozzo', 'delle ginestre', 'del fico vecchio', 'dei papaveri', 'della fornace', 'del granaio', 'delle rondini', 'del campanile', 'dei noccioli', 'della chiusa', 'del platano', 'delle api', 'del ruscello', 'dei salici', 'della pietra bianca', 'del cippo', 'delle volpi', 'del fontanone', 'dei carpini', 'della vecchia pesa', 'del belvedere', 'delle cicogne', 'del maniscalco', 'dei mandorli', 'della torretta', 'del vivaio', 'delle lanterne', 'del guado', 'dei ciliegi', 'della segheria', 'del noce', 'delle allodole', 'del pergolato', 'dei faggi', 'della cisterna', 'del frantoio', 'delle poiane', 'del sambuco', 'dei castagni', 'della ferriera', 'del casello dismesso', 'delle dune', 'del crocevia', 'dei larici', 'della meridiana', 'del torchio', 'delle starne', 'del biancospino', 'dei cedri', 'della fattoria gialla', 'del poggio', 'delle gazze', 'del lavatoio', 'dei gelsomini', 'della conca', 'del faggeto', 'delle pale eoliche', 'del semaforo spento', 'dei mirti', 'della stadera', 'del mulino ad acqua', 'delle cave', 'del tasso', 'dei ginepri', 'della lepre', 'del silo', 'delle ortensie', 'del barbagianni', 'dei rovi', 'della spianata', 'del capanno', 'delle marcite', 'del riccio', 'dei pruni', 'della banderuola', 'del cavalcavia'];
const INIZI = ['Area di sosta', 'Sosta', 'Piazzale'];
const DOTAZIONI = ['SDRG', 'DR', 'SDR', 'SRG', 'SDR', 'DRG', 'SDG', 'R'];
const NOTE = ['', '', 'Si entra anche di notte.', '', 'Fondo sconnesso vicino all’uscita.', '', '', 'Bar aperto presto.', '', 'Posti lunghi per i bilici in fondo a destra.', ''];

/** La data di `indietro` giorni prima di OGGI, mai di domenica. */
function giorno(indietro: number): string {
  const d = new Date(`${OGGI}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - indietro);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function riempi(scritti: Luogo[], passo = 95): Luogo[] {
  const usati = new Set(scritti.map((l) => l.nome));
  // tutte le combinazioni, una volta sola: cambiano insieme il posto e la prima parola
  const liberi = INIZI.flatMap((_, giro) => POSTI.map((posto, i) => `${INIZI[(i + giro) % INIZI.length]} ${posto}`)).filter((v) => !usati.has(v));
  const tutti = [...scritti];
  const citta = (id: string) => CITTA.find((c) => c.id === id)!.p;
  let n = 0;
  for (const [a, b, via = []] of TRATTI) {
    const linea = [citta(a), ...via, citta(b)];
    const lungo = lunghezze(linea).at(-1)!;
    const km = tutti
      .filter((l) => l.tipo === 'sosta')
      .map((l) => distanzaDallaTratta(l.posizione, linea))
      .filter((d) => d.scarto <= 12)
      .map((d) => d.lungo)
      .sort((x, y) => x - y);
    const fermate = [0, ...km, lungo];
    for (let i = 1; i < fermate.length; i++) {
      const vuoto = fermate[i]! - fermate[i - 1]!;
      const parti = Math.ceil((vuoto * CURVE) / passo);
      for (let j = 1; j < parti; j++) {
        const nome = liberi[n];
        if (!nome) throw new Error('nomi di fantasia finiti: allungare l’elenco');
        tutti.push({
          id: `p${tutti.length + 1}`,
          nome,
          tipo: 'sosta',
          posizione: lungoIlTratto(`${a}-${b}`, (fermate[i - 1]! + (vuoto * j) / parti) / lungo, n % 2 ? 1 : -1),
          servizi: [...DOTAZIONI[(n * 5) % DOTAZIONI.length]!].map((s) => SIGLE[s]!),
          posti: 22 + ((n * 17) % 70),
          nota: NOTE[n % NOTE.length]!,
          da: n % 3 ? 'Sandro' : 'Katia',
          il: giorno(12 + ((n * 37) % 300)),
        });
        n++;
      }
    }
  }
  return tutti;
}

export const LUOGHI: Luogo[] = riempi(SCRITTI);
