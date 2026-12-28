// Rigenera pagina/mappa.json dai file di Natural Earth (paesi 1:50m, pubblico dominio).
// Uso: node strumenti/mappa.mjs <cartella con ne_50m_admin_0_countries.shp e .dbf>
// I dati scaricati non stanno nel repo: qui resta solo il disegno alleggerito.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { proietta } from '../src/proiezione.ts';
import { anello, costruisci, leggiColonna, leggiForme, ritaglia, semplifica } from './topologia.mjs';

const cartella = process.argv[2];
if (!cartella) throw new Error('uso: node strumenti/mappa.mjs <cartella dei dati>');
const file = (est) => readFileSync(join(cartella, `ne_50m_admin_0_countries.${est}`));

const RIQUADRO = [-30, 34, 45, 73]; // lon min, lat min, lon max, lat max
const TOLLERANZA = 2.2; // chilometri
const AREA_MINIMA = 250; // km², sotto le isole non si vedono

const forme = leggiForme(file('shp'));
const sigle = leggiColonna(file('dbf'), 'ADM0_A3');
const continenti = leggiColonna(file('dbf'), 'CONTINENT');
const europei = new Set(sigle.filter((_, i) => continenti[i] === 'Europe'));

const paesi = forme.map((anelli, i) => ({
  id: sigle[i],
  anelli: anelli
    .map((a) => ritaglia(a.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]), RIQUADRO))
    .filter((a) => a.length > 3),
})).filter((p) => p.anelli.length);

const topo = costruisci(paesi);
const archi = topo.archi.map((a) => semplifica(a.map(proietta), TOLLERANZA));

const area = (r) => Math.abs(r.reduce((s, p, i) => s + (i ? r[i - 1][0] * p[1] - p[0] * r[i - 1][1] : 0), 0)) / 2;

/** Tracciato SVG con coordinate intere relative. */
function tracciato(punti, chiuso) {
  let [px, py] = [0, 0];
  let d = '';
  punti.forEach(([x, y], i) => {
    const [ix, iy] = [Math.round(x), Math.round(y)];
    if (!i) d = `M${ix} ${iy}l`;
    else if (ix !== px || iy !== py) d += `${ix - px} ${iy - py} `;
    [px, py] = [ix, iy];
  });
  return d.trim().replace(/ -/g, '-') + (chiuso ? 'z' : '');
}

const terra = topo.anelli
  .map((r) => anello(archi, r.archi))
  .filter((r) => area(r) >= AREA_MINIMA)
  .map((r) => tracciato(r, true))
  .join('');

// Si disegnano solo i confini fra due Stati di cui almeno uno europeo. I tratti
// contestati restano senza linea: la mappa serve a guidare, non a prendere parte.
const contestato = (a, b, arco) => {
  const coppia = [a, b].sort().join('-');
  if (coppia === 'KOS-SRB' || a.startsWith('CY') || b.startsWith('CY')) return true;
  const [lon, lat] = arco[arco.length >> 1];
  return coppia === 'RUS-UKR' && lon > 31 && lon < 38 && lat < 47.5;
};
const confini = topo.usi
  .flatMap((u, i) => {
    const [a, b] = [...new Set(u)];
    if (!b || !(europei.has(a) || europei.has(b)) || contestato(a, b, topo.archi[i])) return [];
    return [tracciato(archi[i], false)];
  })
  .join('');

const uscita = new URL('../pagina/mappa.json', import.meta.url);
writeFileSync(uscita, JSON.stringify({ fonte: 'Made with Natural Earth (1:50m, 5.1.1, pubblico dominio)', terra, confini }));
console.log(`paesi ${paesi.length}, archi ${archi.length}, terra ${terra.length} byte, confini ${confini.length} byte`);
