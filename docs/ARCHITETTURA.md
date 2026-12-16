# Architettura, database e API · V3

```mermaid
flowchart TD
  PR[GitHub PR] --> CI[Actions con permessi di lettura]
  CI --> QA[PostgreSQL, Supabase locale, Chromium, Lighthouse]
  CI -->|main e richiesta manuale| Static[Artefatto statico]
  Static -->|approvazione e pubblicazione manuale| CF[Cloudflare Pages]
  CF --> Web[PWA e menù di emergenza]
  CF --> Admin[Pannello]
  Web -->|get_public_catalog| RPC[PostgREST e RPC]
  Admin --> Auth[Supabase Auth e TOTP]
  Auth -->|JWT AAL2| RPC
  Web -->|facoltativo| Edge[Pages Functions]
  Edge -->|RPC limitate con segreto server| RPC
  RPC --> DB[(PostgreSQL privato con RLS)]
  Web -->|azione del cliente| WA[wa.me]
```

La pubblicazione del sito è manuale. Le modifiche di catalogo passano direttamente da PostgreSQL. Le Functions opzionali sono codice separato da compilare assieme al sito al rilascio. Il canale WhatsApp non fornisce callback di spedizione o pagamento.

## Confini e contratti

POST JSON su /rest/v1/rpc/NOME con chiave pubblicabile. Per le funzioni del personale occorre anche un bearer token Supabase. Il client non imposta ruolo o diritti. Il catalogo è uno schema privato, senza privilegi tabellari per anon e authenticated. Le funzioni privilegiate usano search_path vuoto e oggetti qualificati.

| RPC | Accesso e risultato |
|---|---|
| get_public_catalog() | Revisione live, asOf, menu, settings filtrate, hours, offers valide in Europe/Rome. |
| admin_can_enroll() | Controlla se l'account può configurare il secondo fattore. |
| admin_get_catalog(), admin_save_catalog(), admin_discard_draft() | Profilo attivo, JWT valido e AAL2. Salvataggio transazionale di payload e riferimenti attesi a pubblicazione e bozza. Conflitto 40001 se la versione è cambiata. |
| admin_history(), admin_history_snapshot(revision) | Storico autorizzato e fotografia di una versione. Il recupero crea una nuova pubblicazione. |
| admin_metrics() | Ultimi 30 giorni per ora locale, evento e prodotto oppure offerta. |
| admin_orders(target,previous,state) | Senza argomenti legge la lista operativa. Con tre argomenti cambia lo stato se quello precedente coincide. Owner o manage_orders. |
| admin_card | info, lookup, stamp e redeem con owner o manage_cards. configure e reverse riservati al titolare. Riferimento univoco per tipo di operazione. |
| collect_metrics, module_request, register_order, loyalty_access | Ruolo anon della Function con segreto aggiuntivo obbligatorio. Le chiavi pubblicabili da sole non bastano. |

Le tre rotte applicative richiedono POST JSON dalla stessa origine. Cookie privato solo per la tessera, risposte no-store, nessun accesso cross-origin concesso. Limiti per indirizzo trasformato con HMAC orario, senza salvare l'IP in PostgreSQL. Origin limita i browser, l'autorizzazione è separata. Quote condivise per utenti sotto lo stesso NAT. Gli eventi statistici sono stime manipolabili.

| Rotta | Input e comportamento |
|---|---|
| /api/metrics | Fino a 20 coppie kind,id per lotto, 3000 byte e 360 eventi/ora. Scarta campi aggiuntivi e ID estranei. Risposta 204 anche se il budget è esaurito. |
| /api/orders | UUID v4, revision, items con id/person/quantity/options, zone o null, loyalty facoltativo e amount in centesimi. 24 kB, 50 righe, 20 tentativi/ora. Il server ricostruisce le scelte, verifica disponibilità e ricalcola. Il DB ricontrolla revisione e freschezza. |
| /api/card | create, recover, rules, read, save, forget. 512 byte, lettura tramite cookie privato. [Limiti e condizioni](FEDELTA.md). |

## Dati e invarianti

- Le migrazioni iniziali definiscono revisioni, puntatore live, bozze, profili, catalogo normalizzato con chiavi e vincoli, e registro immutabile. La migrazione operations aggiunge la sospensione delle consegne. Il seed storico vale solo per una nuova installazione.
- module_config ha una sola riga. edge_hash conserva esclusivamente il digest. metrics e budgets sono aggregati e contatori orari. Le statistiche escludono nome, telefono, indirizzo, identificatore del cliente e contenuti dei messaggi.
- orders conserva UUID, data, righe sintetiche dal catalogo, totale, modalità e stato. Le note libere e le preferenze testuali restano su WhatsApp. Il percorso è In attesa → Confermato → In preparazione → Pronto → eventuale In consegna → Completato. Annullamento prima del completamento. Le richieste parziali passano soltanto su WhatsApp.
- cards ha saldo intero non negativo. Il controllo saldo e l'aggiornamento usano la stessa transazione PostgreSQL. Un riferimento duplicato annulla l'intera modifica. module_log registra attore, soggetto, istante, operazione e variazione. Solo lo staff verifica l'acquisto. Due numeri diversi per una ricevuta reale non sono riconoscibili automaticamente.
- Il catalogo online è autoritativo. Nessuna risposta amministrativa, sessione o risposta RPC viene salvata dal service worker. Lo snapshot di emergenza usa dati statici senza offerte, etichetta i prezzi da verificare e impedisce il checkout automatico.
