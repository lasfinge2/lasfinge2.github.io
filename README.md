# La Sfinge 2

Menù statico di La Sfinge 2, Via Roma 7/A, Lanzo Torinese. L’app usa HTML, CSS e JavaScript nativi e non richiede un account cliente o un backend. WhatsApp apre un riepilogo che il cliente può controllare e inviare.

## Avvio in locale

Servono Node.js 22 e Python 3. Esegui `npm run dev` e apri `http://127.0.0.1:8000`. Esegui `npm run lint`, `npm test` e `npm run build` prima di preparare un aggiornamento. Per provare l’artefatto usa `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`. La build richiede una cartella `dist` assente o rimossa dopo una prova precedente.

- `data/menu.json` contiene categorie, prodotti, prezzi in centesimi, disponibilità e opzioni. Mantieni gli ID esistenti quando rinomini un prodotto.
- `data/offers.json` contiene le promozioni autorizzate.
- `data/settings.json` contiene recapiti, consegna, prodotti consigliati, eventuali social, recensioni e tessera fedeltà.
- `data/opening-hours.json` contiene gli orari delle sedi e le eccezioni secondo l’ora di Roma. Il sito riguarda la sede di Via Roma.
- `assets/js/core.mjs` valida i dati e calcola disponibilità, orari e prezzi. Le interfacce sono in `app.mjs` e `cart.mjs`.
- `sw.js` abilita la consultazione offline e usa una versione legata alla build.

## Aggiornamenti dal pannello locale

Estrai il pacchetto del pannello in una cartella separata dal repository. Avvia `Avvia.command` oppure `python3 -m http.server 8780 --bind 127.0.0.1` nella cartella estratta e apri `http://127.0.0.1:8780`. Importa i quattro file JSON del repository quando lavori su una revisione nuova. Il pannello salva le modifiche nella scheda e permette di esportare i singoli file o un backup completo. Tieni il backup al di fuori del repository. Il pannello non ha credenziali e non è incluso nell’artefatto.

Sostituisci in `data/` solo i file JSON esportati che vuoi proporre. Un prezzo scritto nel pannello come 6,50 viene esportato come 650. Un prezzo vuoto richiede conferma del negozio. Indica gli allergeni soltanto dopo verifica. Per gli asset carica un’immagine locale approvata in `img/` e inserisci il relativo percorso. I link per recensioni e social e le condizioni della tessera cartacea si visualizzano quando il titolare li compila.

La configurazione iniziale conserva i prezzi pubblicati e parte con zero promozioni. Per un menù famiglia o altra offerta combinata aggiungi i prodotti e le quantità nella promozione, poi imposta il prezzo fisso, lo sconto percentuale o lo sconto in euro. Le date e gli orari sono locali di Roma, con inizio incluso e fine esclusa. Le fasce che attraversano mezzanotte usano il giorno d’inizio. Per una promozione di consegna gratuita inserisci la soglia e attivala solo dopo autorizzazione. La consegna gratuita si applica alle zone verificate; la soglia si calcola sul subtotale prodotti più supplementi prima degli sconti. Una priorità maggiore passa per prima e, a parità di priorità, si ordina per ID. Due sconti si cumulano sugli stessi articoli solo se autorizzati reciprocamente. Gli sconti interessano il prezzo base, esclusi i supplementi. Gli sconti sui combinati si applicano ai gruppi completi presenti nel carrello.

Per gli orari, inserisci fasce separate come `10:30-15:00, 17:00-24:00`. Un giorno senza fasce è chiuso. Le eccezioni per data sostituiscono il programma ordinario e una chiusura straordinaria interrompe anche un’eventuale fascia ereditata dal giorno precedente. Le tariffe configurate sono 2,00 € a Lanzo e 3,00 € indicativi fuori Lanzo. I gusti e le bibite richieste restano soggetti alla conferma del negozio. Il campo bibita accetta una preferenza testuale perché il catalogo esistente non indica le bibite comprese nei singoli menù.

## Pubblicazione e rollback

Apri una pull request con i JSON aggiornati e attendi la revisione del titolare. La pipeline verifica sintassi, schema, test, file consentiti, collegamenti interni statici e alcuni formati di credenziali. Il job è in sola lettura e non pubblica il sito. Dopo revisione e merge autorizzato, un responsabile può avviare manualmente la pipeline sul branch principale e scaricare l’artefatto `sito-statico`. Il deploy effettivo va eseguito sull’hosting approvato. Usare l’artefatto, non l’intera checkout.

L’app è tecnicamente compatibile con un host statico HTTPS. GitHub Pages limita i siti destinati principalmente a facilitare transazioni commerciali, quindi il flusso di ordinazione richiede la verifica del titolare prima di usare quel servizio. Valuta un hosting statico gratuito adatto a questa attività, ad esempio Cloudflare Pages, e verifica le condizioni applicabili. Per cambiare dominio aggiorna la voce `canonical` nelle impostazioni e ricostruisci l’artefatto. Per tornare indietro, ricostruisci e ripubblica l’ultimo commit approvato oppure proponi un revert da sottoporre a revisione.

- [Limiti di GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [Condizioni aggiuntive di GitHub](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#pages)
- [Limiti di Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/)

## Privacy e limiti

Il carrello locale memorizza ID prodotto, quantità, opzioni strutturate, indice della persona e prezzo di riferimento per rilevare variazioni. Ricalcola sempre dai dati aggiornati. Nomi, note, indirizzi, citofono e preferenze testuali restano in memoria nella scheda. Aprendo WhatsApp i dati del riepilogo passano al servizio esterno. Il negozio deve verificare recapito e testo dell’informativa, identità del titolare, finalità, tempi di conservazione, basi giuridiche e diritti applicabili. I dati legali che il titolare non ha fornito restano da completare.

La PWA conserva l’ultimo menù consultabile offline. L’invio richiede una verifica online dei dati. Il carrello, il prezzo e il testo WhatsApp restano modificabili da chi controlla il browser. Un ordine viene accettato soltanto quando il negozio risponde e verifica il riepilogo. Quantità globali, coupon monouso e disponibilità in tempo reale richiedono un sistema condiviso.

## Verifica nel browser

Il progetto separato `tools/audit` blocca le versioni di Lighthouse e Playwright nel proprio lockfile. Esegui `npm ci --prefix tools/audit --ignore-scripts`. Servi la build sulla porta 8765 e imposta `SFINGE_CHROME` al percorso del tuo Chrome se diverso da `/usr/bin/google-chrome`. Avvia `npm run browser --prefix tools/audit` per simulare ordine, consegna e modalità offline. Il test intercetta il passaggio a WhatsApp. Il secondo workflow esegue il test su Linux e salva il rapporto Lighthouse della build locale come artefatto della CI.
