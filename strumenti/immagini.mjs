// Rifà le immagini del README e le copertine, con scatti veri della pagina.
//   npm run build && npm run immagini
import { join } from 'node:path';
import { aspetta, conBrowser, RADICE } from './browser.mjs';
import { componi, etichetta, filo, portatile, telefono } from './componi.mjs';

await conBrowser(async ({ browser, apri }) => {
  const scatto = async (opzioni, fai) => {
    const page = await apri(opzioni);
    if (fai) { await page.evaluate(fai); await aspetta(250); }
    const png = await page.screenshot();
    await page.browserContext().close();
    return png;
  };
  const salva = async (nome, opzioni, fai) => {
    const page = await apri(opzioni);
    if (fai) { await page.evaluate(fai); await aspetta(250); }
    await page.screenshot({ path: join(RADICE, 'immagini', `${nome}.png`) });
    await page.browserContext().close();
    console.log(`immagini/${nome}.png`);
  };

  await salva('mappa', { w: 1440, dpr: 1.5 });
  await salva('notte', { w: 1440, dpr: 1.5, tema: 'dark' }, "document.querySelector('[data-da=ber]').click()");

  const pc = await scatto({ w: 1440, dpr: 1.5 });
  const giorno = await scatto({ w: 390, dpr: 2 });
  const notte = await scatto({ w: 390, dpr: 2, tema: 'dark' });
  // orario e nome della sosta scritti in copertina sono quelli che mostra la pagina
  const pagina = await apri({ w: 1440 });
  const sosta = await pagina.evaluate(() => ({
    ora: document.querySelector('.r-dati b').textContent,
    nome: document.querySelector('.r-nome').textContent.trim(),
  }));
  await pagina.browserContext().close();

  await componi(browser, 'telefono', 900, 940, telefono(giorno, 'left:40px;top:20px;width:390px') + telefono(notte, 'left:470px;top:20px;width:390px'));

  await componi(browser, 'copertina', 1600, 900, `
    <div style="position:absolute;left:80px;top:96px;width:520px"><h1>Dove mi<br>fermo<br>stanotte?</h1><p style="margin-top:24px">La strada, le ore di guida<br>e il posto dove dormire.</p>${filo}
    <p style="margin-top:20px;font:700 56px S;color:#12211b">${sosta.ora}</p><p style="font-size:26px">${sosta.nome}, sorvegliata</p></div>
    ${portatile(pc, 'left:640px;top:110px;width:920px')}${telefono(notte, 'left:560px;top:330px;width:270px')}${etichetta}`, 'background:#f6f3ed');

  await componi(browser, 'coppia', 820, 900, `
    <div style="position:absolute;left:56px;top:56px;right:56px"><h1>Dove mi fermo<br>stanotte?</h1><p style="margin-top:14px">Propone la sosta prima che<br>finiscano le ore di guida.</p></div>
    ${portatile(pc, 'left:-200px;top:360px;width:980px')}${telefono(notte, 'left:56px;top:430px;width:270px')}${etichetta}`, 'background:#f6f3ed;border-radius:36px');
});
