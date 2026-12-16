# Sicurezza

## Minacce e misure

I dati JSON, il carrello del browser, le note e gli URL sono superfici non attendibili. Il catalogo è validato prima dell’uso. Il frontend usa nodi DOM e testo, valida i percorsi delle immagini, fissa la destinazione WhatsApp al numero del negozio e calcola gli importi in centesimi con il catalogo corrente. Le promozioni vengono ricalcolate dopo ogni cambio e prima del riepilogo. Le note non sono salvate nel browser. Il pannello usa sessioni Supabase in memoria e richiede un profilo autorizzato e MFA TOTP. Il database valida la scadenza del JWT e il livello AAL2 ad ogni operazione amministrativa. Il catalogo è in uno schema privato con RLS a negazione predefinita. Il pubblico riceve solo la revisione pubblicata tramite una RPC in sola lettura. Le RPC amministrative conservano uno storico append-only lato database.

La CSP vieta script e stili inline, plug-in e invii dei form. La build autorizza il solo dominio Supabase configurato in `connect-src`. Il codice dell’SDK è incluso nell’artefatto. Le API, le credenziali e le risposte amministrative sono escluse dalla cache della PWA. Il service worker rimane entro il perimetro del sito e non intercetta WhatsApp. L’artefatto usa una lista positiva di file. Su Cloudflare Pages il file _headers aggiunge protezione contro framing, sniffing e downgrade HTTP. Le Functions gestiscono direttamente le proprie risposte. Verificare le intestazioni effettive prima del rilascio. Il blocco temporaneo dopo HTTP 429 affianca i limiti di Supabase Auth.

## Moduli opzionali

I privilegi di gestione ordini e tessere sono indipendenti per gli editor. Un segreto lato server protegge le RPC dei moduli pubblici, oltre a quote e validazione. Non sostituisce MFA per lo staff. Il QR identifica la tessera. Il saldo cliente richiede il codice privato di recupero o il suo cookie HttpOnly. [Dettagli della tessera](docs/FEDELTA.md). Un clic o una richiesta pendente non provano una vendita. Consultare [contratti e confini](docs/ARCHITETTURA.md) e [recupero account e rotazione](docs/OPERAZIONI.md).

## Rischi residui

Un sito statico non può impedire completamente la manipolazione del browser o garantire l’autenticità di un messaggio WhatsApp. Il negozio deve ricontrollare prezzi, disponibilità, promozioni, consegna e totale. L’orologio del dispositivo è indicativo. Il controllo dei segreti riconosce alcuni formati e non garantisce che una cronologia sia priva di credenziali.

## Segnalazioni

Contatta il titolare tramite i recapiti del sito e condividi in privato l’impatto, la versione e le condizioni osservate. Evita dati personali, credenziali e prove invasive sul sito pubblico. Se una credenziale è esposta, revocala o ruotala sul servizio emittente, verifica i log e rimuovila dalla versione corrente. La rimozione dai file non revoca la credenziale. Concorda ogni eventuale riscrittura della cronologia con il titolare.
