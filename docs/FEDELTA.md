# La Sfinge 2 · Tessera digitale

Modulo V3 da attivare dopo collaudo e approvazione. La pagina del menù resta https://lasfinge2.pages.dev/ e il QR stampato continua a puntare a quella radice. I QR individuali sono separati.

## Al cliente

1. Dal menù scegli **Fedeltà** e poi **Crea la mia tessera**. È gratuita, senza account, email o telefono.
2. Conserva subito il codice privato di recupero. Viene mostrato una sola volta. Chi lo possiede può consultare la tessera e i movimenti. Senza una copia potresti perdere l'accesso.
3. **Salva su questo telefono** mantiene l'accesso per 180 giorni in quel browser. **Scarica QR** salva solo il codice da mostrare alla cassa. Se cambi dispositivo, vai su /fedelta/, apri **Ho già una tessera** e inserisci il codice privato.
4. Per ordinare online scegli **Usa la mia tessera** nel carrello oppure inserisci il codice sotto il QR. Controlla il messaggio WhatsApp e invialo. Il negozio verifica il pagamento. Rimane possibile ordinare senza tessera e usare la tessera cartacea.

## Alla cassa

- In **Tessere** usa **Scansiona QR**, scegli una foto del QR o incolla il codice sotto il QR e premi **Cerca**. Non chiedere il codice privato. Verifica che il cliente presenti la tessera corretta prima del riscatto.
- Per un acquisto fisico o tramite sola chat usa sempre lo stesso riferimento fiscale univoco, ad esempio data-cassa-numero. Usa da 4 a 48 lettere latine, numeri o trattini. Evita dati personali. Non registrare la stessa vendita una seconda volta con un riferimento diverso.
- Per gli ordini online registrati, confronta il messaggio e il pagamento, completa l'ordine e apri **Verifica pagamento e tessera**. Il pannello riporta UUID e prodotti netti. Per ordini registrati senza tessera usa il loro UUID nella ricerca manuale dopo aver aperto la tessera. Non usare anche lo scontrino per la stessa vendita.
- Conta i prodotti pagati dopo gli sconti, escludendo sempre la consegna. Per esempio 7,50 € totali con 2 € di consegna danno 5,50 € di prodotti, quindi un timbro. Se i prodotti valgono esattamente 5 € non assegnare timbri. Per 20 € ne spetta comunque uno solo. Spunta il pagamento verificato e conferma.
- Con 10 timbri scegli Panino kebab, Arrotolato kebab o Tacos L. I supplementi si pagano a parte. Il cliente può ritirare subito o più avanti. Con 12 timbri, dopo il ritiro, ne restano 2. Il solo riscatto non dà timbri. Per un ritiro successivo usa un riferimento univoco dell'operazione.
- Il titolare può usare **Storna movimento** specificando il motivo. Il movimento originale rimane nello storico e compare la compensazione. Lo storno non può generare un saldo negativo o essere ripetuto. Il riferimento originale resta occupato. In caso di errore di rete ricarica il saldo e controlla i movimenti prima di riprovare.
- Il titolare modifica soglia minima esclusa, numero di timbri e nomi dei premi in **Condizioni del programma**. La modifica vale subito per tutti i saldi. I premi sono voci da riconoscere alla cassa. Il carrello non azzera prezzi e supplementi.
- I totali mostrano tessere create, timbri e premi al netto degli storni. Una tessera abituale registra almeno due acquisti validi in 30 giorni. La stessa persona potrebbe avere più tessere.

## Per il tecnico

La migrazione 20261216040000_loyalty.sql segue le tre migrazioni V3 precedenti. Mantiene i movimenti in catalog.module_log, usa riferimento univoco, versione del saldo, blocco di riga e vincolo di saldo non negativo. I ruoli applicativi non possono aggiornare o eliminare il registro. La lettura anonima precedente tramite UUID è ritirata. Eventuali vecchie tessere senza digest rimangono gestibili dal personale. Prima di attivare verificare se ne esistano e concordare l'eventuale trasferimento dopo verifica di possesso. Non rendere pubblico il saldo per consentire il recupero.

Il QR contiene solo un UUID casuale. Il codice di recupero usa 20 byte casuali, con digest SHA-256 nel database. L'accesso viene conservato in un cookie Secure, HttpOnly, SameSite Strict circoscritto a /api/card. I dati non vengono memorizzati nella cache della PWA. La cronologia cliente esclude personale, ricevute, motivi e importi. Disattivare log di body e cookie. Tutelare anche i backup e concordare il trattamento di tessere inattive, registro e saldi.

Le API pubbliche richiedono origine corretta, limiti di dimensione e secret tra Function e database. I budget per ora sono 4 creazioni per sorgente, 100 creazioni complessive e 60 letture per sorgente. L'HMAC cambia ogni ora. Una rete condivisa può esaurire il proprio budget. Le verifiche manuali dei pagamenti rimangono necessarie. Non sono presenti un collegamento al registratore di cassa o una prova automatica dell'invio WhatsApp.

## Attivazione controllata

1. Lasciare la produzione invariata fino all'approvazione. Usare in collaudo un progetto separato con soli dati di prova. Leggere OPERAZIONI.md e verificare la baseline. Prima di qualunque modifica al database reale eseguire backup cifrato di schema, dati, sequenze, dipendenze Auth e configurazione. Ripristinare la copia in un ambiente privato e confrontare saldo e storico per tessera.
2. Applicare solo le migrazioni mancanti in ordine. Il valore NULL in reward_threshold mantiene disattivata la tessera. Verificare che minimum_cents sia 500 e prizes contenga i tre premi concordati. Impostare reward_threshold a 10 solo alla prima attivazione autorizzata. Non sovrascrivere condizioni già personalizzate.
3. Configurare EDGE_SECRET e relativo digest come in OPERAZIONI.md, SFINGE_SUPABASE_URL e SFINGE_SUPABASE_PUBLISHABLE_KEY nel runtime. Impostare SFINGE_CARD=true in build e runtime. Pubblicare insieme dist e functions solo dopo autorizzazione. L'opzione SFINGE_ORDERS resta indipendente. Senza di essa è possibile associare la tessera via WhatsApp e usare la ricevuta verificata.
4. Controllare da HTTPS che solo /admin/scanner/ consenta camera=(self). Il resto del sito deve restare camera=(). In Chrome Android e Safari iPhone provare permesso, rifiuto, foto, inserimento manuale, scansione da un secondo schermo, chiusura della fotocamera e ritorno al pannello. Confermare che il QR stampato del menù continui ad aprire la radice. Verificare i costi della Function e le quote gratuite.
5. Per sospendere impostare reward_threshold a NULL conservando il valore precedente e disabilitare SFINGE_CARD. Mantenere i dati e ripristinare se necessario il deployment precedente. Non riaprire la vecchia lettura per UUID. Dopo un guasto confrontare i movimenti per riferimento prima di riattivare le assegnazioni.
