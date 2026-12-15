/* ============================================================
   LA SFINGE 2 – DATI DEL MENÙ
   Per aggiornare prezzi, ingredienti o prodotti modifica SOLO
   questo file, poi riapri index.html nel browser e stampa in PDF
   (vedi LEGGIMI.md).
   n = nome · d = ingredienti/descrizione · p = prezzo (senza €)
   Un prezzo vuoto ("") non viene stampato.
   ============================================================ */
window.MENU = {

  info: {
    nome: "LA SFINGE 2",
    attivita: "Pizza & Kebab",
    forno: "Forno a legna",
    slogan: "Il gusto che conquista.",
    indirizzo: "Via Roma 7/A",
    citta: "Lanzo Torinese",
    whatsapp: "392 126 9273",
    whatsappLink: "https://wa.me/393921269273",
    telefono: "0123 870199",
    apertura: "Aperti tutti i giorni",
    orari: ["10:30 – 15:00", "17:00 – 24:00"],
    consegnaLanzo: "2,00",
    consegnaFuori: "3,00",
    // Nota a piè di pagina sull'asterisco. Il menù originale non la riporta:
    // scrivi qui il testo (es. "* Prodotto surgelato") per stamparla su ogni pagina.
    notaAsterisco: "",
    // Nota allergeni (facoltativa). Lascia "" per non stamparla.
    notaAllergeni: ""
  },

  // Percorsi delle foto (cartella foto/). Lascia "" per mostrare lo spazio segnaposto.
  foto: {
    copertina: "foto/hero.jpg",
    pizze1: "foto/pizze1.jpg",
    pizze2: "foto/pizzakebab.jpg",
    calzone: "foto/calzone.jpg",
    farinata: "foto/farinata.jpg",
    kebab: "foto/kebab.jpg",
    combo: "foto/combo.jpg",
    snack: "foto/patatine.jpg"
  },

  // Pagina 2 (stesso ordine del menù originale)
  pizze1: [
    { n: "Focaccia bianca", d: "", p: "4,00" },
    { n: "Marinara", d: "pomodoro, aglio, origano", p: "4,50" },
    { n: "Biancaneve", d: "mozzarella", p: "5,50" },
    { n: "Margherita", d: "pomodoro, mozzarella, basilico", p: "5,50" },
    { n: "Cipolla", d: "pomodoro fresco, mozzarella, cipolla", p: "6,00" },
    { n: "Funghi", d: "pomodoro, mozzarella, funghi", p: "7,00" },
    { n: "Greca", d: "pomodoro, mozzarella, olive", p: "7,00" },
    { n: "Melanzana", d: "pomodoro, mozzarella, melanzane", p: "7,00" },
    { n: "Napoletana", d: "pomodoro, mozzarella, acciughe", p: "7,00" },
    { n: "Patate", d: "pomodoro, mozzarella, patatine fritte", p: "7,00" },
    { n: "Rucola", d: "pomodoro, mozzarella, rucola", p: "7,00" },
    { n: "Wurstel", d: "pomodoro, mozzarella, wurstel", p: "7,00" },
    { n: "Quattro stagioni", d: "pomodoro, mozzarella, prosciutto, funghi, carciofi, olive", p: "8,00" },
    { n: "Bismark", d: "pomodoro, mozzarella, prosciutto, uovo", p: "8,00" },
    { n: "Bufala", d: "pomodoro, mozzarella di bufala", p: "8,00" },
    { n: "Calzone della casa", d: "pomodoro, mozzarella, prosciutto, funghi", p: "8,00" },
    { n: "Diavola", d: "pomodoro, mozzarella, salamino piccante", p: "8,00" },
    { n: "Donald Duck", d: "pomodoro, mozzarella, spinaci, gorgonzola", p: "8,00" },
    { n: "Friarielli", d: "pomodoro, mozzarella, friarielli", p: "8,00" },
    { n: "Gorgonzola", d: "pomodoro, mozzarella, gorgonzola", p: "8,00" },
    { n: "Italia", d: "pomodoro fresco, mozzarella, rucola", p: "8,00" },
    { n: "Maratona", d: "pomodoro, mozzarella, prosciutto, fontina", p: "8,00" },
    { n: "Mon Mon", d: "pomodoro, mozzarella, prosciutto, panna", p: "8,00" },
    { n: "Parmigiana", d: "pomodoro, mozzarella, melanzane, parmigiano", p: "8,00" },
    { n: "Romana", d: "pomodoro, mozzarella, olive nere, capperi, acciughe", p: "8,00" },
    { n: "Salsiccia", d: "pomodoro, mozzarella, salsiccia", p: "8,00" }
  ],

  // Pagina 3
  pizze2: [
    { n: "Tedesca", d: "pomodoro, mozzarella, uovo, wurstel", p: "8,00" },
    { n: "Tirolese", d: "pomodoro, mozzarella, salame, wurstel", p: "8,00" },
    { n: "Tonno e cipolla", d: "pomodoro, mozzarella, tonno, cipolla", p: "8,00" },
    { n: "Vegetariana", d: "pomodoro, mozzarella, verdure di stagione", p: "8,00" },
    { n: "Gustosa", d: "pomodoro, mozzarella, melanzane, fontina", p: "8,00" },
    { n: "Simpatica", d: "pomodoro, mozzarella, olive nere, gorgonzola, fontina", p: "8,00" },
    { n: "Salsiccia e wurstel", d: "pomodoro, mozzarella, salsiccia, wurstel", p: "8,00" },
    { n: "Quattro formaggi", d: "pomodoro, mozzarella, formaggi misti", p: "8,00" },
    { n: "Certosino", d: "pomodoro fresco, stracchino, rucola", p: "8,00" },
    { n: "Capricciosa", d: "pomodoro, mozzarella, prosciutto, funghi, carciofi, salamino, olive", p: "8,00" },
    { n: "Americana", d: "pomodoro, mozzarella, wurstel, patatine fritte*", p: "8,00" },
    { n: "Calzone Egitto", d: "pomodoro, mozzarella, carne kebab", p: "8,00" },
    { n: "La Sfinge", d: "pomodoro, mozzarella, carne kebab", p: "8,00" },
    { n: "Gorgonzola e noci", d: "pomodoro, mozzarella, gorgonzola, noci", p: "8,00" },
    { n: "Gorgonzola e mais", d: "pomodoro, mozzarella, gorgonzola, mais", p: "8,00" },
    { n: "Gorgonzola e cipolla", d: "pomodoro, mozzarella, gorgonzola, cipolla", p: "8,00" },
    { n: "Salame e funghi", d: "pomodoro, mozzarella, salame, funghi", p: "8,00" },
    { n: "Atomica", d: "pomodoro, mozzarella, salame, peperoni, prosciutto, funghi, wurstel", p: "8,00" },
    { n: "Salsiccia e friarielli", d: "pomodoro, mozzarella, salsiccia, friarielli", p: "8,00" },
    { n: "Salsiccia e cipolla", d: "pomodoro, mozzarella, salsiccia, cipolla", p: "8,00" },
    { n: "Prosciutto e funghi", d: "pomodoro, mozzarella, prosciutto, funghi", p: "8,00" },
    { n: "Prosciutto", d: "pomodoro, mozzarella, prosciutto", p: "8,00" },
    { n: "Frutti di mare", d: "pomodoro, mozzarella, frutti di mare", p: "9,00" },
    { n: "Pizza kebab", d: "pomodoro, mozzarella, carne kebab, insalata, cipolla, salse", p: "8,00" },
    { n: "Pizza al tegamino", d: "gusto a scelta", p: "" }
  ],

  pizzeMaxi: [
    { n: "Pizza maxi Margherita", d: "pomodoro, mozzarella", p: "13,00" },
    { n: "Pizza maxi mista", d: "2 gusti a scelta", p: "20,00" },
    { n: "Pizza maxi kebab", d: "pomodoro, mozzarella, carne kebab, insalata, cipolla, salse", p: "20,00" }
  ],

  calzoni: [
    { n: "Calzone kebab", d: "pomodoro, mozzarella, carne kebab, pomodoro fresco, salse", p: "8,00" },
    { n: "Calzone classico", d: "pomodoro, mozzarella, prosciutto", p: "8,00" },
    { n: "Calzone farcito", d: "pomodoro, mozzarella, prosciutto, funghi, salamino", p: "8,00" }
  ],

  farinate: [
    { n: "Farinata", d: "", p: "3,00" },
    { n: "Farinata farcita", d: "", p: "4,00" },
    { n: "Farinata 4 formaggi", d: "", p: "5,00" }
  ],

  kebab: [
    { n: "Kebab", d: "kebab*, insalata, pomodoro fresco, cipolla, salse a scelta", p: "5,00" },
    { n: "Kebab con mozzarella", d: "kebab*, insalata, pomodoro fresco, cipolla, salse a scelta, mozzarella", p: "6,50" },
    { n: "Kebab con falafel", d: "kebab*, falafel*, insalata, pomodoro fresco, cipolla, salse a scelta", p: "7,00" },
    { n: "Kebab con 4 formaggi", d: "kebab*, insalata, pomodoro fresco, cipolla, salse a scelta, mozzarella, fontina, gorgonzola, grana", p: "7,50" },
    { n: "Kebab maxi arrotolato", d: "kebab*, insalata, pomodoro fresco, cipolla, salse a scelta", p: "8,00" }
  ],

  panini: [
    { n: "Falafel", d: "falafel*, insalata, pomodoro fresco, cipolla, salse a scelta", p: "5,00" },
    { n: "Kofta", d: "carne tritata, insalata, pomodoro fresco, verdure grigliate, salse a scelta", p: "6,00" },
    { n: "Cotoletta", d: "cotoletta di pollo*, insalata, pomodoro fresco, cipolla, salse a scelta", p: "5,00" }
  ],

  tacos: {
    sizes: [
      { label: "M", meats: 1, taco: 6, menu: 8 },
      { label: "L", meats: 2, taco: 7, menu: 9 },
      { label: "XL", meats: 3, taco: 8, menu: 10 }
    ],
    meats: ["Kebab", "Cordon bleu", "Burger", "Prosciutto", "Wurstel", "Salsiccia"],
    sauces: ["Pepper", "Curry", "Barbecue", "Maionese", "Ketchup", "Algerina", "Yogurt", "Brasile", "Biggy", "Piccante", "Samurai", "Andalusa"],
    cheddarPrice: 1
  },

  burger: [
    { n: "Burger", d: "carne tritata, insalata, pomodoro fresco, cipolla, formaggio, salse a scelta", p: "5,00" },
    { n: "Hot dog", d: "wurstel, pane, salse a scelta", p: "4,00" }
  ],

  piatti: [
    { n: "Piatto kebab", d: "kebab*, patatine fritte*, insalata, pomodoro fresco, salse a scelta", p: "9,00" },
    { n: "Piatto falafel", d: "falafel*, patatine fritte*, insalata, pomodoro fresco, salse a scelta", p: "9,00" },
    { n: "Piatto kofte", d: "carne tritata*, patatine fritte*, insalata, pomodoro fresco, salse a scelta", p: "9,00" },
    { n: "Piatto cotoletta", d: "cotoletta di pollo*, insalata, pomodoro fresco, patatine fritte*, salse a scelta", p: "9,00" },
    { n: "Piatto Bandidos", d: "Bandidos*, patatine fritte*, insalata, pomodoro fresco, salse a scelta", p: "9,00" },
    { n: "Piatto misto pollo", d: "alette di pollo*, nuggets di pollo, Bandidos, insalata, pomodoro fresco, patatine fritte*, salse a scelta", p: "9,00" }
  ],

  combo: [
    { n: "Panino kebab menù", d: "panino kebab*, patatine fritte*, salse a scelta", p: "8,00" },
    { n: "Arrotolato kebab menù", d: "arrotolato kebab*, patatine fritte*, salse a scelta", p: "8,00" },
    { n: "Panino falafel menù", d: "panino falafel*, patatine fritte*, salse a scelta", p: "8,00" },
    { n: "Arrotolato falafel menù", d: "arrotolato falafel*, patatine fritte*, salse a scelta", p: "8,00" },
    { n: "Panino burger menù", d: "panino burger*, patatine fritte*, salse a scelta", p: "8,00" },
    { n: "Panino cotoletta menù", d: "panino cotoletta*, patatine fritte*, salse a scelta", p: "8,00" }
  ],

  pizzaMenu: [
    { n: "Trancio pizza menù", d: "trancio di pizza, patatine fritte*, salse a scelta", p: "6,00" },
    { n: "Margherita pizza menù", d: "pizza Margherita*, patatine fritte*, salse a scelta", p: "8,00" }
  ],

  studenti: {
    prezzo: "6,50",
    voci: ["Panino o arrotolato kebab*", "Patatine fritte*", "Salse a scelta", "Bibita a scelta"]
  },

  snack: [
    { n: "Nuggets", d: "carne di pollo impanata, 6 pezzi", p: "5,00" },
    { n: "Alette di pollo", d: "alette di pollo impanate, 6 pezzi", p: "5,00" },
    { n: "Patatine fritte", d: "patatine fritte*, salse a scelta", p: "3,00" },
    { n: "Crocchette", d: "8 pezzi", p: "3,50" },
    { n: "Fagottini", d: "1 pezzo, con mozzarella", p: "1,00" },
    { n: "Arancino", d: "1 pezzo", p: "1,00" }
  ],

  dolci: [
    { n: "Baklava", d: "4 pezzi", p: "3,00" },
    { n: "Kadayif", d: "1 pezzo", p: "1,50" }
  ],

  bevande: [
    { n: "Acqua in bottiglietta", d: "50 cl", p: "1,00" },
    { n: "Bibite in lattina", d: "33 cl", p: "2,00" },
    { n: "Bibite in bottiglietta grande", d: "", p: "3,50" }
  ]
};
