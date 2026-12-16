# Configurazione e pubblicazione di La Sfinge 2

**Solo per una nuova installazione.** Per il progetto esistente seguire [la procedura incrementale V3](docs/OPERAZIONI.md). Non ripetere il seed. La guida operativa V3 prevale sulle istruzioni storiche di hosting.

## Configura il progetto Supabase

1. Crea un progetto Supabase Free. Per un ambiente di verifica, usa un progetto separato con gli stessi criteri. Scegli una regione europea adatta alla sede e conserva la credenziale PostgreSQL nel tuo gestore di password.
2. In **Authentication**, abilita il login con email e password, disattiva **Allow new users to sign up** e la registrazione anonima. Nelle impostazioni MFA, abilita iscrizione e verifica TOTP. La registrazione è disabilitata anche nel file di configurazione dello stack locale. La configurazione locale non modifica le impostazioni del progetto ospitato.
3. Da una postazione fidata, installa la CLI Supabase. Esegui `supabase login`, poi `supabase link --project-ref RIFERIMENTO_PROGETTO` e `supabase db push` nella radice di questo repository. Verifica prima il riferimento del progetto. Le migration creano lo schema e importano automaticamente il catalogo iniziale senza sovrascrivere una pubblicazione già presente. Per rigenerare il SQL di importazione in una cartella di lavoro usa `node tools/seed-sql.mjs percorso-nuovo.sql`.
4. Lascia esposto lo schema API `public` e lascia `catalog` privato. Verifica le autorizzazioni con un utente anonimo, con un account ordinario e con un amministratore. Il catalogo è accessibile tramite `get_public_catalog`. Il token assegnato dopo TOTP deve avere AAL2 per leggere e modificare le versioni amministrative.

[Configurazione Auth](https://supabase.com/docs/guides/auth/general-configuration) · [Autenticazione multifattore](https://supabase.com/docs/guides/auth/auth-mfa) · [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Crea il primo amministratore

1. In **Authentication → Users**, usa **Add user** per creare l’account del titolare con una credenziale robusta concordata tramite un canale privato. Verifica l’identità e l’indirizzo prima di confermare l’account nel progetto. Consegna al titolare account e credenziale in privato.
2. Copia l’UUID mostrato nella scheda dell’utente. Esegui il seguente SQL in **SQL Editor**, con l’UUID appena verificato.

```sql
insert into catalog.admin_profiles (user_id, role)
values ('UUID-VERIFICATO-DEL-TITOLARE', 'owner');
```

3. Il titolare apre `/admin/`, accede e associa il QR o la chiave alla sua app di autenticazione. Il codice a sei cifre completa il primo accesso. Verifica il logout e un secondo accesso da telefono.
4. Assegna `editor` soltanto a collaboratori autorizzati a modificare e pubblicare il catalogo. L’assegnazione dei ruoli avviene dal database. Per interrompere l’accesso, imposta `enabled=false` nel profilo e revoca le sessioni tramite Auth. In caso di perdita del secondo fattore, verifica l’identità del titolare, disabilita temporaneamente il profilo e gestisci il ripristino del fattore con un operatore Supabase autorizzato.

## Crea e pubblica l’artefatto statico

Imposta nell’ambiente di build soltanto le due variabili pubbliche.

```sh
export SFINGE_SUPABASE_URL=https://RIFERIMENTO.supabase.co
export SFINGE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_INSERISCI_LA_CHIAVE_PUBBLICA
npm ci
npm test
npm run build
```

La build include la configurazione pubblica e aggiunge esattamente quell’origine Supabase alla CSP. In GitHub Actions puoi configurarle come variabili del repository. Senza configurazione la build resta consultabile in modalità di emergenza e il pannello mostra che manca la connessione. Tieni password, token CLI e chiavi segrete nel gestore di credenziali. [Chiavi Supabase](https://supabase.com/docs/guides/getting-started/api-keys)

Le condizioni di GitHub Pages limitano l’hosting gratuito di siti diretti principalmente a facilitare transazioni commerciali. È preferibile predisporre Cloudflare Pages per il flusso di ordinazione. Dopo approvazione, prova la cartella `dist` su un progetto di staging e verifica MFA, bozza, pubblicazione, rilettura catalogo e arresto dell’ordine quando Supabase è indisponibile. Per il rilascio, carica **solo** `dist` con Direct Upload o imposta la directory di output del build su `dist`. Per cambiare dominio, aggiorna `canonical` in `data/settings.json` prima della build. Se il database contiene già una revisione, esporta un JSON dal pannello, aggiorna anche il valore `settings.canonical` nel backup, poi importalo e pubblicalo quando il nuovo dominio è pronto. Configura gli header HTTP dell’host, inclusi `X-Content-Type-Options: nosniff`, HTTPS e `frame-ancestors 'none'` per il pannello. La pipeline prepara e verifica la build. La messa online è un’operazione autorizzata a parte.

[Condizioni di GitHub Pages](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#pages) · [Limiti di Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/)

## Continuità, backup e ripristino

- Il menù pubblico recupera la revisione all’apertura, dopo il ritorno online e periodicamente mentre la pagina è visibile. Il checkout rilegge i dati prima di aprire WhatsApp. In emergenza mostra la copia statica con prezzi da verificare, esclude le offerte e lascia disponibili i recapiti. Il negozio conferma manualmente ogni ordine.
- Dal pannello, esporta un JSON dopo cambi importanti e salvalo in un archivio privato. Per ripristinarlo, apri **Backup**, importa `backup-sfinge2.json`, controlla l’anteprima, salva eventualmente una bozza e premi **Salva e pubblica**. Lo storico permette anche di recuperare una revisione pubblicata.
- Per un recupero completo, mantieni una copia logica separata con gli strumenti Supabase/PostgreSQL. Esegui il backup dello schema `catalog` tramite una connessione amministrativa e testa il ripristino su un progetto isolato, conservando i riferimenti agli utenti Auth o riassegnando i ruoli agli UUID di destinazione. Una copia JSON non comprende profili, bozze altrui o audit. Conserva credenziali, dump e copie del log fuori dal repository.
- Il piano Free indica due progetti, 500 MB di database per progetto, 5 GB di egress e 5 GB di egress in cache, 50.000 utenti attivi mensili e sospensione dopo una settimana di inattività. Se il progetto viene sospeso, riattivalo dal dashboard e verifica di nuovo login e pubblicazione. Monitora spazio e traffico, perché lo storico conserva le revisioni pubblicate. [Prezzi e limiti Supabase](https://supabase.com/pricing)

## Verifica

`npm test` esegue il ricalcolo del carrello e le migration su PostgreSQL con PGlite. I test impostano i ruoli e simulano i claim JWT già verificati dal gateway. I test Playwright provano il sito con un’API simulata. Il job GitHub Actions `supabase` avvia uno stack temporaneo sul runner, applica le migration e prova accesso, TOTP e API con account di prova generati sul momento. Esegui il collaudo di staging con Supabase Auth reale per verificare la firma e scadenza dei JWT, il primo TOTP, il secondo accesso e l’applicazione delle impostazioni Auth ospitate.
