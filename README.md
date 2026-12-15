# La Sfinge – Menù online

Sito statico (GitHub Pages). Modifica prezzi/piatti in `build.py`, poi `python3 build.py` rigenera `index.html` e i QR.

## Pubblicazione
1. Su GitHub crea il repository `lasfinge.github.io` (pubblico, dentro l organizzazione `lasfinge`).
2. Carica tutti i file di questa cartella (o `git push`).
3. Settings → Pages → Source: `main` / root.
4. Il sito sarà su https://lasfinge.github.io/ — stampa `qr-menu.png`.

Se l'indirizzo è diverso, cambia `SITE_URL` in `build.py` e rilancia lo script (serve `pip install qrcode pillow`).
