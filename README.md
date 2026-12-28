# Dove mi fermo stanotte?

**La strada, le ore di guida e il posto dove dormire.**

## [▶ Provalo nel browser](https://framort.github.io/mini-poi/)

[![La mappa d’Europa con il viaggio da Rotterdam a Verona e la sosta proposta per la notte](immagini/mappa.png)](https://framort.github.io/mini-poi/)

Scegli da dove parti e dove vai: la pagina percorre la strada e ti dice dove fare la pausa e dove passare la notte, prima che finiscano le ore.

> Aree di sosta, officine, magazzini, lavaggi, nomi e note sono tutti **inventati**. Le regole sulle ore sono **semplificate**: non è uno strumento per rispettare i tempi di guida e di riposo previsti dalla legge.

## Cosa fa

- **La risposta per prima**: «Stanotte ti fermi a…», con orario e chilometro.
- **Sosta sorvegliata** preferita di notte, anche un po’ prima.
- **Filtri**: solo sorvegliate, con docce, officine, magazzini, lavaggi.
- **Scheda di ogni punto**: stalli, servizi, la nota lasciata da chi c’è passato.
- **Aggiungi il tuo punto** toccando la mappa.
- **Guarda il viaggio**: il camion percorre la tratta.
- **Resta da te**: i punti che aggiungi stanno nel tuo browser. Niente server, niente cookie, nessun servizio di mappe esterno.

<p align="center">
<img src="immagini/telefono.png" width="720" alt="Sul telefono: la mappa e la sosta di stanotte, di giorno e di notte">
</p>

![La tratta da Berlino a Bari in modalità notte](immagini/notte.png)

## Le regole usate

Pausa di 45 minuti entro 4 ore e 30 di guida, 9 ore di guida al giorno, 11 ore di riposo, 70 km/h di media. Il percorso segue una rete semplificata fra 44 città: chilometri e orari sono indicativi.

## Sotto il cofano

TypeScript senza dipendenze, mappa disegnata in SVG.

| File | Cosa fa |
|---|---|
| [`src/viaggio.ts`](src/viaggio.ts) | Propone le soste in base alle ore rimaste |
| [`src/geo.ts`](src/geo.ts) | Distanza di un punto dalla tratta |
| [`src/strade.ts`](src/strade.ts) | Rete fra le città e strada più corta |
| [`src/luoghi.ts`](src/luoghi.ts) | Filtri, raggruppamento, punti aggiunti |
| [`src/proiezione.ts`](src/proiezione.ts) | Proiezione conica per l’Europa |
| [`strumenti/mappa.mjs`](strumenti/mappa.mjs) | Ricava la mappa leggera dai dati dei paesi |

## La mappa

Made with Natural Earth (1:50m, paesi, versione 5.1.1, pubblico dominio). Il file leggero è già nel progetto. Per rifarlo, scarica i paesi 1:50m da [naturalearthdata.com](https://www.naturalearthdata.com/), estrai lo zip fuori dal progetto e lancia:

```bash
npm run mappa -- <cartella con i file .shp e .dbf>
```

I confini fra paesi vicini sono semplificati una volta sola, così continuano a combaciare. Sono un disegno di sfondo, senza alcun valore politico: alcuni tratti contesi non sono tracciati.

## In locale

Serve Node 24 o più recente.

```bash
npm ci
npm test
npm run avvia      # poi apri http://127.0.0.1:4173
```

Immagini e prove a schermo usano un browser senza finestra: servono Chrome o Edge (il percorso si può dare con la variabile `BROWSER`) e `puppeteer-core`, che non è fra le dipendenze del progetto.

```bash
npm i --no-save puppeteer-core
npm run build
npm run immagini   # rifà le immagini di questa pagina e le copertine
npm run prove      # tastiera, movimento ridotto e altre prove a schermo
```

## Licenze

Codice MIT. Mappa: Natural Earth, pubblico dominio. Caratteri Source Sans 3 e Source Serif 4, licenza OFL (testi in [`pagina/font`](pagina/font)).

Scritto da [Francesco Mortillaro](https://mp-software.org). Vuoi il tuo? [mp-software.org](https://mp-software.org)
