# La Sfinge 2

**V3 in revisione** · Cloudflare Pages, Supabase e GitHub Actions. Nessun rilascio automatico. I moduli aggiuntivi sono spenti.

[Tessera digitale](docs/FEDELTA.md) · [Guida negozio](docs/TITOLARE.md) · [Architettura, database e API](docs/ARCHITETTURA.md) · [Rilascio e ripristino](docs/OPERAZIONI.md) · [Sicurezza](SECURITY.md) · [Novità](CHANGELOG.md) · [Portfolio IT/EN](docs/PORTFOLIO.md)

Menù statico di La Sfinge 2, Via Roma 7/A, Lanzo Torinese. L’app usa HTML, CSS e JavaScript nativi e non richiede un account cliente. WhatsApp apre un riepilogo che il cliente può controllare e inviare.

## Avvio in locale

Servono Node.js 22 e Python 3. Esegui `npm ci`, `npm run lint`, `npm test` e `npm run build`. Avvia `npm run dev` per servire la cartella generata. Apri il sito su `http://127.0.0.1:8000/` e il pannello su `http://127.0.0.1:8000/admin/`. Per una nuova build, sposta o rimuovi il precedente artefatto `dist`.

La copia di emergenza usa tre JSON in `data/` ed esclude le offerte. La seconda migrazione carica i 102 prodotti, le categorie, le impostazioni, gli orari e le offerte iniziali. PostgreSQL diventa la fonte del catalogo pubblico. [Configurazione Supabase, primo accesso, pubblicazione e ripristino](SUPABASE.md).

## Gestione dal pannello

1. Accedi a `/admin/` con l’account autorizzato e il codice dell’app di autenticazione.
2. Scegli una sezione. Puoi salvare o pubblicare direttamente dalla scheda aperta. Per modificare più schede prima della pubblicazione, premi **Applica modifiche alla scheda** dopo ciascuna modifica.
3. Usa **Anteprima** per controllare i prodotti e le offerte visibili al momento. Usa **Salva bozza** per conservare le modifiche in privato oppure **Salva e pubblica** per renderle pubbliche.
4. Usa **Storico** per consultare le operazioni, scaricare una versione pubblicata o caricarla nell’anteprima. Usa **Backup** per esportare o importare un catalogo.

Le bozze sono personali. Se un altro amministratore pubblica, il pannello rifiuta una pubblicazione basata sulla revisione precedente. Esporta la tua copia prima di ricaricare e confronta le modifiche con il menù corrente. Per sostituire deliberatamente l’intero catalogo, scarta l’eventuale bozza precedente, importa il backup e controlla l’anteprima prima di pubblicare.

Scrivi i prezzi in euro, per esempio 6,50. Un prezzo vuoto richiede conferma del negozio. Indica gli allergeni dopo verifica. Puoi riutilizzare i percorsi delle immagini incluse nell’artefatto. Per pubblicare un nuovo file di immagine serve aggiornare gli asset statici.

Date e fasce delle offerte seguono l’ora di Roma, con inizio incluso e fine esclusa. Le fasce che attraversano mezzanotte usano il giorno d’inizio. Per un combinato aggiungi prodotti e quantità prima di impostare lo sconto. La consegna gratuita si applica alle zone verificate. Gli sconti interessano il prezzo base, esclusi i supplementi. Una priorità maggiore passa per prima e la cumulabilità richiede l’autorizzazione reciproca. Il costo iniziale è 2,00 € a Lanzo e 3,00 € indicativi fuori Lanzo.

Per gli orari, inserisci fasce separate come `11:00-15:00, 17:00-23:00`. Un giorno senza fasce è chiuso. Le eccezioni sostituiscono il programma ordinario e una chiusura straordinaria interrompe anche un’eventuale fascia ereditata dal giorno precedente.

## Privacy e limiti

Il carrello locale memorizza ID prodotto, quantità, opzioni strutturate, indice della persona e prezzo di riferimento per rilevare variazioni. Ricalcola sempre dai dati aggiornati. Nomi, note, indirizzi, citofono e preferenze testuali restano in memoria nella scheda. Aprendo WhatsApp i dati del riepilogo passano al servizio esterno. Il negozio deve verificare recapito e testo dell’informativa, identità del titolare, finalità, tempi di conservazione, basi giuridiche e diritti applicabili. I dati legali che il titolare non ha fornito restano da completare.

La PWA conserva il menù statico di emergenza. Le offerte sono nascoste quando il database è indisponibile. L’invio richiede una verifica online dei dati. Il carrello, il prezzo e il testo WhatsApp restano modificabili da chi controlla il browser. Un ordine viene accettato soltanto quando il negozio risponde e verifica il riepilogo. Quantità globali, coupon monouso e disponibilità in tempo reale richiedono un sistema condiviso.

## Verifica nel browser

Il progetto separato `tools/audit` blocca le versioni di Lighthouse e Playwright nel proprio lockfile. Esegui `npm ci --prefix tools/audit --ignore-scripts`. Servi la build sulla porta 8765 e imposta `SFINGE_CHROME` al percorso del tuo Chrome se diverso da `/usr/bin/google-chrome`. Avvia `npm run browser --prefix tools/audit` per simulare ordine, consegna e modalità offline. Il test intercetta il passaggio a WhatsApp. Il secondo workflow esegue il test su Linux e salva il rapporto Lighthouse della build locale come artefatto della CI.
