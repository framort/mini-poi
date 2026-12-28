// Prove a schermo: nomi mai coperti, mappa che non si carica, tastiera, movimento ridotto.
//   npm run build && node strumenti/prove.mjs [cartella per gli scatti]
import { join } from 'node:path';
import { aspetta, conBrowser } from './browser.mjs';

const scatti = process.argv[2];
let guasti = 0;
const esito = (ok, cosa, dettaglio = '') => {
  if (!ok) guasti++;
  console.log(`${ok ? 'ok  ' : 'KO  '} ${cosa}${dettaglio ? `  ${dettaglio}` : ''}`);
};
const scatta = async (page, nome) => { if (scatti) await page.screenshot({ path: join(scatti, `${nome}.png`) }); };

/** Cambia città in molti modi e controlla che partenza, arrivo e «stanotte» restino scoperti. */
const nomiCoperti = (passo) => `(async () => {
  const sel = (n) => document.querySelector('[name=' + n + ']');
  const metti = (n, v) => { sel(n).value = v; sel(n).dispatchEvent(new Event('input', { bubbles: true })); };
  const citta = [...sel('da').options].map((o) => o.value);
  const disegnato = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const r = (e) => e.getBoundingClientRect();
  const taglia = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
  let prove = 0; const male = [];
  for (let i = 0; i < citta.length; i += ${passo}) for (let j = 0; j < citta.length; j += 3) {
    const a = citta[i], b = citta[(j + i) % citta.length];
    if (a === b) continue;
    metti('da', a); metti('a', b); await disegnato(); prove++;
    const nomi = [...document.querySelectorAll('.m-nomi text.capo, .m-nomi .bandiera rect')].map(r);
    const segni = [...document.querySelectorAll('.tappa path, .filtri, .comandi')].map(r);
    if (nomi.some((q, k) => segni.some((s) => taglia(q, s)) || nomi.some((s, h) => h !== k && taglia(q, s)))) male.push(a + '-' + b);
  }
  return { prove, male };
})()`;

const fuoco = () => {
  const e = document.activeElement;
  if (!e || e === document.body) return { chi: 'nessuno', visibile: false };
  const s = getComputedStyle(e);
  const anello = s.outlineStyle !== 'none' || !!e.querySelector?.('.bersaglio') && getComputedStyle(e.querySelector('.bersaglio')).stroke !== 'none';
  const nome = (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40) || e.getAttribute('name') || e.id;
  return { chi: `${e.tagName.toLowerCase()} ${nome}`, visibile: anello };
};

await conBrowser(async ({ apri }) => {
  // ---- nomi ----
  for (const [w, passo] of [[360, 2], [390, 1], [1440, 2]]) {
    const page = await apri({ w });
    const { prove, male } = await page.evaluate(nomiCoperti(passo));
    esito(!male.length, `nomi scoperti a ${w} px su ${prove} viaggi`, male.slice(0, 5).join(' '));
    await page.browserContext().close();
  }

  // ---- la mappa non si carica ----
  for (const w of [390, 1440]) {
    const page = await apri({ w, prima: async (p) => {
      await p.setRequestInterception(true);
      p.on('request', (r) => (r.url().endsWith('mappa.json') ? r.respond({ status: 503, body: '' }) : r.continue()));
    } });
    await scatta(page, `senza-mappa-${w}`);
    esito(await page.$eval('#senza-mappa', (e) => !e.hidden && e.textContent.includes('non si è caricata')), `senza mappa a ${w}: c’è il messaggio`);
    await page.click('#senza-mappa [data-azione=elenco]');
    esito(await page.$$eval('.elenco li', (l) => l.length > 200), `senza mappa a ${w}: l’elenco si apre`);
    await page.click('.elenco li button');
    esito(await page.$eval('#scheda', (e) => !e.hidden), `senza mappa a ${w}: la scheda si apre`);
    await scatta(page, `senza-mappa-scheda-${w}`);
    await page.browserContext().close();
  }

  // ---- tastiera ----
  const page = await apri({ w: 1440 });
  const giro = [];
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(fuoco);
    if (giro.length && f.chi === giro[0].chi) break;
    giro.push(f);
  }
  const senzaAnello = giro.filter((f) => !f.visibile && f.chi !== 'nessuno');
  esito(!senzaAnello.length, `Tab: ${giro.length} tappe, tutte con il fuoco visibile`, senzaAnello.map((f) => f.chi).join(' | '));
  for (const voluto of ['Vai al viaggio', 'Passa alla', 'Soste', 'Ingrandisci', 'Mappa d’Europa', 'Sosta 1', 'Il viaggio', 'Guarda il viaggio'])
    esito(giro.some((f) => f.chi.includes(voluto)), `Tab raggiunge «${voluto}»`);

  const su = async (selettore, tasto = 'Enter') => {
    await page.$eval(selettore, (e) => e.focus());
    await page.keyboard.press(tasto);
    await aspetta(150);
    return (await page.evaluate(fuoco)).chi;
  };
  const resta = async (selettore, cosa, tasto) => {
    const chi = await su(selettore, tasto);
    esito(chi !== 'nessuno' && (await page.$eval(selettore, (e) => e === document.activeElement)), `${cosa}: il fuoco resta lì`, chi);
  };
  await resta('[data-valore=docce]', 'filtro');
  await page.keyboard.press('Enter');
  await resta('.inverti', 'inverti');
  await resta('[data-da=ber]', 'esempio');
  await resta('.parti', 'guarda il viaggio');
  await page.keyboard.press('Enter');
  await resta('#tema', 'tema');
  await page.$eval('#mappa', (e) => e.focus());
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('+');
  esito((await page.evaluate(fuoco)).chi.includes('Mappa'), 'mappa: frecce e più, il fuoco resta');

  let chi = await su('.tappa[data-id]');
  esito(chi.includes('Scheda'), 'Invio su una sosta apre la scheda e ci porta', chi);
  await page.keyboard.press('Escape');
  await aspetta(150);
  chi = (await page.evaluate(fuoco)).chi;
  esito(chi.includes('Sosta'), 'Esc chiude e torna alla sosta', chi);

  await su('[data-vista=punti]');
  chi = await su('.elenco li button');
  esito(chi.includes('Scheda'), 'dall’elenco si apre la scheda', chi);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await aspetta(150);
  esito(await page.$eval('.elenco li button', (e) => e === document.activeElement), 'chiusa la scheda si torna alla riga dell’elenco');

  chi = await su('[data-azione=aggiungi]');
  esito(chi.includes('Usa il centro'), 'aggiungi: porta a «Usa il centro»', chi);
  await page.keyboard.press('Enter');
  await aspetta(150);
  esito(await page.evaluate(() => !!document.activeElement.closest('#nuovo')), 'si apre il modulo del punto, col fuoco dentro');
  await page.keyboard.type('Piazzale da tastiera');
  await page.keyboard.press('Enter');
  await aspetta(300);
  chi = (await page.evaluate(fuoco)).chi;
  esito(chi.includes('Scheda: Piazzale da tastiera'), 'salvato: il fuoco va sulla scheda nuova', chi);
  await su('#scheda .togli');
  chi = (await page.evaluate(fuoco)).chi;
  esito(chi !== 'nessuno', 'tolto il punto, il fuoco non si perde', chi);
  esito(!page.errori.length, 'nessun errore in console', page.errori.slice(0, 3).join(' | '));
  await page.browserContext().close();

  // ---- movimento ridotto: il camion salta da una sosta all'altra ----
  for (const fermo of [true, false]) {
    const p = await apri({ w: 1440, fermo });
    await p.click('.parti');
    const posti = [];
    for (let i = 0; i < 24; i++) {
      await aspetta(100);
      posti.push(await p.$eval('.m-camion', (g) => g.firstElementChild?.getAttribute('transform') ?? ''));
    }
    const diversi = new Set(posti).size;
    esito(fermo ? diversi <= 3 : diversi > 8, `${fermo ? 'movimento ridotto' : 'movimento normale'}: ${diversi} posizioni in 2,4 s`);
    await scatta(p, fermo ? 'movimento-ridotto' : 'movimento-normale');
    const animazioni = await p.evaluate(() => { document.querySelector('.tappa[data-id]').dispatchEvent(new MouseEvent('click', { bubbles: true })); return new Promise((r) => requestAnimationFrame(() => r(document.getAnimations().length))); });
    esito(fermo ? animazioni === 0 : animazioni > 0, `${fermo ? 'movimento ridotto' : 'movimento normale'}: ${animazioni} animazioni CSS all’apertura della scheda`);
    await p.browserContext().close();
  }
});

console.log(guasti ? `${guasti} prove non superate` : 'Tutte le prove superate.');
process.exitCode = guasti ? 1 : 0;
