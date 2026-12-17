# La Sfinge 2 · Cloud e DevSecOps

## Italiano

Ho esteso un menù PWA per una pizzeria di Lanzo Torinese con un pannello che permette al negozio di pubblicare prezzi, disponibilità e promozioni senza rilasciare nuovo codice. Cloudflare Pages distribuisce l'applicazione. Supabase gestisce autenticazione e PostgreSQL. Ho preparato funzioni serverless facoltative per statistiche aggregate, richieste d'ordine e tessere digitali.

Per la gestione degli accessi ho combinato MFA TOTP, ruoli applicativi, RLS e funzioni SQL con privilegi limitati. Ho separato bozze e pubblicazioni e impedito che una modifica concorrente sovrascriva il lavoro di un collega. La pipeline GitHub Actions controlla dipendenze, segreti riconoscibili, migrazioni, permessi, esperienza mobile e prestazioni. Il rilascio resta soggetto ad approvazione manuale.

Ho verificato in ambiente isolato il recupero del catalogo e documentato monitoraggio, gestione degli incidenti, backup e disaster recovery. Ho mantenuto il canale WhatsApp distinguendo i clic dagli ordini confermati dal negozio.

## English

I extended a restaurant menu PWA with a dashboard that lets staff publish price, stock and promotion changes independently of application releases. Cloudflare Pages serves the frontend. Supabase provides authentication and PostgreSQL. I prepared optional serverless functions for aggregate analytics, order requests and digital loyalty cards.

I implemented least-privilege access using TOTP MFA, application roles, row-level security and narrowly scoped SQL functions. Separate drafts and version checks prevent conflicting updates. The GitHub Actions pipeline checks dependency advisories, recognizable secrets, migrations, authorization, mobile workflows and Lighthouse scores. Production releases require manual approval.

I tested catalog recovery in an isolated database and documented infrastructure security, monitoring, incident response, backups and disaster recovery. The ordering flow distinguishes WhatsApp clicks from orders confirmed by staff.
