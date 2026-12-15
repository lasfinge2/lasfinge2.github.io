# Sicurezza

## Minacce e misure

I dati JSON, il carrello del browser, le note e gli URL sono superfici non attendibili. Il catalogo è validato prima dell’uso. Il frontend usa nodi DOM e testo, valida i percorsi delle immagini, fissa la destinazione WhatsApp al numero del negozio e calcola gli importi in centesimi con il catalogo corrente. Le promozioni vengono ricalcolate dopo ogni cambio e prima del riepilogo. Le note non sono salvate nel browser. Il pannello locale è consegnato separatamente, senza credenziali o accesso al repository.

La CSP vieta script e stili inline, plug-in e invii dei form. Il codice non include chiamate a runtime di terzi. Il service worker rimane entro il perimetro del sito e non intercetta WhatsApp. L’artefatto usa una lista positiva di file. GitHub Pages non offre in questo progetto il controllo di header HTTP come `frame-ancestors`, HSTS, Permissions-Policy e X-Content-Type-Options. Impostarli a livello di hosting quando disponibili. `frame-ancestors` richiede un header HTTP.

## Rischi residui

Un sito statico non può impedire completamente la manipolazione del browser o garantire l’autenticità di un messaggio WhatsApp. Il negozio deve ricontrollare prezzi, disponibilità, promozioni, consegna e totale. L’orologio del dispositivo è indicativo. Il controllo dei segreti riconosce alcuni formati e non garantisce che una cronologia sia priva di credenziali.

## Segnalazioni

Contatta il titolare tramite i recapiti del sito e condividi in privato l’impatto, la versione e le condizioni osservate. Evita dati personali, credenziali e prove invasive sul sito pubblico. Se una credenziale è esposta, revocala o ruotala sul servizio emittente, verifica i log e rimuovila dalla versione corrente. La rimozione dai file non revoca la credenziale. Concorda ogni eventuale riscrittura della cronologia con il titolare.
