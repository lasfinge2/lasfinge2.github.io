# Genera index.html e i QR. Modifica SITE_URL se il tuo indirizzo GitHub Pages è diverso.
from PIL import Image
import qrcode, html

SITE_URL = "https://lasfinge.github.io/"
WA_NUM = "393532317338"
WA_TEXT = "Ciao, vorrei ordinare:"
TEL = "012329679"

im = Image.open('img/logo.jpg').convert('RGB')
px = im.getpixel((6, 6))
GOLD_BG = '#%02x%02x%02x' % px

P = "pomodoro, mozzarella"
menu = [
 ("pizze","Le nostre pizze","pizze.jpg",[
  ("Focaccia bianca","",3),("Marinara","pomodoro, aglio, origano",4),
  ("Biancaneve","mozzarella, basilico",5),("Margherita","pomodoro, mozzarella, basilico",5),
  ("Cipolla",P+", cipolla",7),("Funghi",P+", funghi",7),("Greca",P+", olive",7),
  ("Melanzana",P+", melanzane",7),("Napoletana",P+", acciughe",7),
  ("Patate",P+", patatine fritte*",7),("Rucola",P+", rucola",7),("Wurstel",P+", wurstel",7)],
  "* prodotto surgelato"),
 ("speciali","Pizze speciali","speciali.jpg",[
  ("Principessa",P+", wurstel, fontina",8),("Bismark",P+", prosciutto, uovo",8),
  ("Bufala","pomodoro, mozzarella di bufala",8),("Diavola",P+", salamino piccante",8),
  ("Donald Duck",P+", spinaci, gorgonzola",8),("Friarielli",P+", friarielli",8),
  ("Gorgonzola",P+", gorgonzola",8),("Maratona",P+", prosciutto, fontina",8),
  ("Prosciutto",P+", prosciutto cotto",8),("Prosciutto e funghi",P+", prosciutto, funghi",8),
  ("Parmigiana",P+", melanzane, parmigiano",8),("Romana",P+", olive nere, acciughe, capperi",8),
  ("Salsiccia",P+", salsiccia",8),("Tedesca",P+", uovo, wurstel",8),
  ("Tonno e cipolla",P+", tonno, cipolla",8),("Gustosa",P+", fontina, melanzane",8),
  ("Paesana",P+", salsiccia fresca, funghi",8),("Italia","pomodoro fresco, mozzarella, rucola",8),
  ("Vegetariana",P+", verdure di stagione",8),("Salsiccia e wurstel",P+", salsiccia, wurstel",8),
  ("Sfinge",P+", carne di kebab*",8),("Americana",P+", wurstel, patatine fritte*",8),
  ("Quattro formaggi",P+", formaggi misti",8),("Certosino","pomodoro fresco, stracchino, rucola",8),
  ("Acropoli",P+", salamino, prosciutto, funghi, fontina",8),
  ("Marsiglia",P+", cipolla, prosciutto, gorgonzola",8),
  ("Capricciosa",P+", prosciutto, funghi, olive, carciofini, salamino",8),
  ("Quattro stagioni",P+", carciofi, funghi, prosciutto cotto, olive",8),
  ("Simpatica",P+", fontina, funghi, olive, gorgonzola",8),
  ("Salsiccia e friarielli","mozzarella, salsiccia, friarielli",8),
  ("Sorpresa Mimmo","ingredienti a sorpresa",8),
  ("Pizza kebab speciale",P+", carne di kebab*, insalata, pomodoro, cipolla, salse",8)],""),
 ("calzoni","Calzoni","calzoni.jpg",[
  ("Calzone della casa",P+", prosciutto, funghi",8),
  ("Calzone Sfinge",P+", carne di kebab*",8)],""),
 ("maxi","Pizze Maxi Ø 46",None,[
  ("Pizza Maxi Margherita",P,10),("Pizza Maxi Kebab",P+", carne di kebab*, insalata, pomodoro, cipolla, salse",20),
  ("Pizza Maxi a scelta","a scelta tra le nostre pizze",20)],""),
 ("farinata","Farinata","farinata.jpg",[
  ("Classica","",3),("Prosciutto e fontina","",5),("Salamino picc. e gorgonzola","",5),("Salsiccia e friarielli","",5)],""),
 ("kebab","Kebab","kebab.jpg",[
  ("Kebab","kebab*, insalata, pomodoro, cipolla, verza, salse",5),
  ("Kebab Maxi arrotolato","kebab*, insalata, pomodoro, cipolla, verza, salse",8)],"Panino o arrotolato, a tua scelta"),
 ("panini","Panini e arrotolati",None,[
  ("Falafel","panino o arrotolato · falafel*, insalata, pomodoro, cipolla, verza, salse",5),
  ("Hamburger","carne di vitello*, insalata, pomodoro, cipolla, verza, salse",5),
  ("Hot dog","wurstel, salse",3)],""),
 ("piatti","Piatti",None,[
  ("Piatto kebab","kebab*, insalata, pomodoro, cipolla, verza, patatine fritte*, salse",7),
  ("Piatto falafel","falafel*, insalata, pomodoro, cipolla, verza, patatine fritte*, salse",7),
  ("Piatto hamburger","hamburger*, insalata, pomodoro, cipolla, verza, patatine fritte*, salse",7),
  ("Piatto misto","salsiccia, hamburger, kebab*, insalata, pomodoro, cipolla, verza, salse",10)],""),
 ("menu-piatti","Menù piatti + Coca Cola",None,[
  ("Piatto kebab menù","",9),("Piatto falafel menù","",9),("Piatto hamburger menù","",9),
  ("Piatto chicken menù","",9),("Piatto misto menù","",11)],""),
 ("menu-panini","Menù panini + Coca Cola","menu-panini.jpg",[
  ("Arrotolato kebab menù","",8),("Panino kebab menù","",8),("Hot dog menù","",8),
  ("Hamburger menù","",8),("Panino chicken menù","",9),("Trancio pizza menù","",6)],"Con patatine fritte e Coca Cola"),
 ("snack","Snack e fritti","patatine.jpg",[("Patatine fritte","a porzione*",3)],""),
 ("dolci","Dolci",None,[("Focaccia Nutella","",5),("Baklava","",1)],""),
 ("bevande","Bevande",None,[
  ("Acqua in bottiglietta","50 cl",1),("The","",2),
  ("Bibite in lattina","33 cl · Coca Cola, Fanta, Sprite",2),("Coca Cola 1,5 lt","",3.5)],""),
]
nav = [("pizze","Le nostre pizze"),("speciali","Pizze speciali"),("calzoni","Calzoni"),("maxi","Pizze Maxi"),
       ("farinata","Farinata"),("kebab","Kebab"),("panini","Panini"),("piatti","Piatti"),
       ("menu-piatti","Menù piatti"),("menu-panini","Menù panini"),("snack","Snack"),("dolci","Dolci"),
       ("bevande","Bevande"),("contatti","Contatti")]

def eur(v): return f"{v:,.2f}".replace(".", ",") + " €"
def esc(s): return html.escape(s)

secs=[]
for sid,title,img,items,note in menu:
    h=f'<section id="{sid}"><h2><span class="dia"></span>{esc(title)}<i></i></h2>'
    if note and not note.startswith('*'): h+=f'<p class="sub">{esc(note)}</p>'
    if img:
        W,H=Image.open('img/'+img).size
    if img: h+=f'<figure class="ph{" sm" if img in ("speciali.jpg","farinata.jpg","patatine.jpg") else ""}"><img src="img/{img}" alt="{esc(title)}" width="{W}" height="{H}"></figure>'
    h+='<ul>'
    for n,d,p in items:
        h+=f'<li><div class="row"><b>{esc(n)}</b><span class="dots"></span><em>{eur(p)}</em></div>'
        if d: h+=f'<p>{esc(d)}</p>'
        h+='</li>'
    h+='</ul>'
    if note.startswith('*'): h+=f'<p class="foot">{esc(note)}</p>'
    h+='</section>'
    secs.append(h)

wa = f"https://wa.me/{WA_NUM}"
page=f'''<!doctype html>
<html lang="it"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>La Sfinge · Menù · Pizza &amp; Kebab a Lanzo Torinese</title>
<meta name="description" content="Menù di La Sfinge, pizza e kebab. Via Matteotti 32, Lanzo Torinese. Ordina su WhatsApp 353 231 7338.">
<meta property="og:title" content="La Sfinge · Pizza &amp; Kebab">
<meta property="og:description" content="Il nostro menù completo. Ordina su WhatsApp 353 231 7338.">
<meta property="og:image" content="img/hero.jpg">
<meta name="theme-color" content="#0d0d0d">
<link rel="icon" href="img/logo.jpg">
<style>
@font-face{{font-family:'Montserrat';src:url(fonts/montserrat-latin-400-normal.woff2) format('woff2');font-weight:400;font-display:swap}}
@font-face{{font-family:'Montserrat';src:url(fonts/montserrat-latin-400-italic.woff2) format('woff2');font-weight:400;font-style:italic;font-display:swap}}
@font-face{{font-family:'Montserrat';src:url(fonts/montserrat-latin-700-normal.woff2) format('woff2');font-weight:700;font-display:swap}}
@font-face{{font-family:'Montserrat';src:url(fonts/montserrat-latin-800-normal.woff2) format('woff2');font-weight:800;font-display:swap}}
@font-face{{font-family:'Playfair';src:url(fonts/playfair-display-latin-600-italic.woff2) format('woff2');font-weight:600;font-style:italic;font-display:swap}}
:root{{--gold:#d4af37;--bg:#0d0d0d;--ink:#fff;--mut:#a9a9a9;--line:#2a2615}}
*{{box-sizing:border-box;margin:0;padding:0}}
html{{scroll-padding-top:64px;-webkit-text-size-adjust:100%}}
body{{background:var(--bg);color:var(--ink);font-family:Montserrat,system-ui,sans-serif;max-width:560px;margin:0 auto;padding-bottom:84px}}
header{{background:{GOLD_BG};text-align:center;padding:12px 0 0;border-radius:0 0 50% 50%/0 0 28px 28px;overflow:hidden}}
header img{{width:68%;max-width:340px;height:auto;display:block;margin:0 auto}}
.hero{{text-align:center;padding:36px 20px 28px}}
.hero h1{{font-size:clamp(34px,10vw,48px);font-weight:700;letter-spacing:.5px}}
.hero .tag{{font-family:Playfair,serif;font-style:italic;font-weight:600;color:var(--gold);font-size:clamp(22px,6vw,30px);letter-spacing:2px;text-transform:uppercase;margin-top:26px}}
.cover{{width:100%;height:auto;display:block}}
.info{{text-align:center;padding:28px 20px;line-height:2;font-size:18px;font-weight:400}}
.info b{{font-weight:700}}
.wa{{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));z-index:20;display:flex;align-items:center;gap:10px;background:#76b83f;color:#0d0d0c;text-decoration:none;font-weight:800;font-size:16px;padding:14px 22px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,.45);white-space:nowrap}}
.wa svg{{width:22px;height:22px}}
.cta{{display:block;margin:0 20px 26px;padding:16px;border-radius:40px;background:var(--gold);color:#111;text-align:center;font-weight:700;text-decoration:none;letter-spacing:.5px}}
nav{{position:sticky;top:0;z-index:10;background:#111;border-bottom:1px solid var(--line)}}
nav .in{{display:flex;gap:10px;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;padding:12px 16px;scrollbar-width:none}}
nav .in::-webkit-scrollbar{{display:none}}
nav a{{flex:none;border:2px solid var(--gold);border-radius:30px;padding:10px 20px;color:var(--gold);font-weight:700;font-size:14px;text-transform:uppercase;text-decoration:none;white-space:nowrap}}
section{{padding:34px 20px 6px}}
h2{{display:flex;align-items:center;gap:14px;color:var(--gold);font-size:clamp(24px,7vw,32px);text-transform:uppercase;font-weight:700;white-space:nowrap}}
h2 i{{flex:1;height:2px;background:var(--gold);min-width:20px}}
.dia{{width:14px;height:14px;background:#6aa84f;transform:rotate(45deg) scale(.8);flex:none}}
.sub{{color:var(--mut);font-style:italic;font-weight:400;margin-top:4px;font-size:18px}}
.ph{{margin:18px 0 6px;border:2px solid var(--gold)}}
.ph.sm{{width:60%;margin-left:auto;margin-right:auto}}
.ph img{{display:block;width:100%;height:auto}}
ul{{list-style:none;margin-top:14px}}
li{{padding:18px 0;border-bottom:1px solid var(--line)}}
.row{{display:flex;align-items:baseline;gap:10px}}
.row b{{font-size:clamp(17px,4.8vw,22px);text-transform:uppercase;font-weight:700}}
.dots{{flex:1;border-bottom:2px dotted rgba(212,175,55,.6);transform:translateY(-4px);min-width:10px}}
.row em{{font-style:normal;color:var(--gold);font-weight:700;font-size:clamp(17px,4.8vw,22px);white-space:nowrap}}
li p{{color:var(--mut);font-style:italic;font-weight:400;margin-top:8px;font-size:clamp(16px,4.6vw,21px);line-height:1.35}}
.foot{{color:var(--mut);font-style:italic;font-weight:400;margin-top:16px}}
#contatti dl{{margin-top:24px}}
#contatti dt{{color:var(--gold);font-weight:700;text-transform:uppercase;font-size:15px;margin-top:26px}}
#contatti dd{{font-weight:700;font-size:21px;line-height:1.5;margin:8px 0 18px;padding-bottom:18px;border-bottom:1px solid var(--line)}}
#contatti a{{color:#fff;text-decoration:none;border-bottom:2px solid #fff}}
.qr{{text-align:center;margin:34px 0 10px}}
.qr h3{{color:var(--gold);text-transform:uppercase;font-size:18px;margin-bottom:18px}}
.qr img{{width:190px;height:190px;background:#fff;padding:16px;border-radius:18px}}
footer{{text-align:center;color:var(--mut);font-weight:400;font-size:14px;line-height:1.8;padding:30px 20px 34px;border-top:1px solid var(--line);margin:34px 20px 0}}
footer img{{width:64px;height:64px;object-fit:cover;border-radius:50%;margin-bottom:12px}}
footer b{{color:var(--gold)}}
</style></head><body>
<header><img src="img/logo.jpg" alt="La Sfinge" width="600" height="550"></header>
<div class="hero"><h1>PIZZA &amp; KEBAB</h1><p class="tag">Il gusto che conquista</p></div>
<img class="cover" src="img/hero.jpg" alt="Pizza e kebab" width="1000" height="445">
<div class="info"><b>Via Matteotti 32</b>, Lanzo Torinese<br>Tutti i giorni <b>11:00–15:00 · 17:00–23:00</b></div>
<nav><div class="in">{"".join(f'<a href="#{i}">{esc(t)}</a>' for i,t in nav)}</div></nav>
{"".join(secs)}
<section id="contatti"><h2><span class="dia"></span>Contatti<i></i></h2><dl>
<dt>Ordinazioni su WhatsApp</dt><dd><a href="{wa}">353 231 7338</a></dd>
<dt>Telefono</dt><dd><a href="tel:{TEL}">0123 29679</a></dd>
<dt>Orari</dt><dd>Aperti tutti i giorni<br>11:00 – 15:00 · 17:00 – 23:00</dd>
<dt>Consegna a domicilio</dt><dd>Spesa minima 10 €<br>A Lanzo 2,00 € · Fuori Lanzo 3,00 €</dd>
<dt>Dove siamo</dt><dd><a href="https://maps.google.com/?q=Via+Matteotti+32+Lanzo+Torinese" target="_blank" rel="noopener">Via Matteotti 32, Lanzo Torinese</a></dd></dl>
<div class="qr"><h3>Scansiona e ordina su WhatsApp</h3><img src="img/qr-whatsapp.png" alt="QR WhatsApp" width="190" height="190"></div></section>
<footer><img src="img/logo.jpg" alt="" width="64" height="64"><br><b>LA SFINGE</b> · Pizza &amp; Kebab · Via Matteotti 32, Lanzo Torinese<br>Tel. 0123 29679 · WhatsApp 353 231 7338</footer>
<a class="wa" href="{wa}" aria-label="Ordina su WhatsApp"><svg viewBox="0 0 24 24" fill="#0d0d0c"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>Ordina su WhatsApp</a>
</body></html>'''
open('index.html','w',encoding='utf-8').write(page)

def qr(data,out):
    q=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,box_size=14,border=3)
    q.add_data(data);q.make(fit=True)
    q.make_image(fill_color="black",back_color="white").save(out)
qr(wa+"?text="+WA_TEXT.replace(" ","%20"),'img/qr-whatsapp.png')
qr(SITE_URL,'qr-menu.png')
open('.nojekyll','w').close()
print("ok",GOLD_BG)
