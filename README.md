# Queen of Chaos — prenovljena različica

## Zagon

Projekt je statična spletna stran z ES moduli. Za lokalni zagon uporabite lokalni HTTP strežnik (ne odpirajte `index.html` neposredno kot `file://`, ker brskalniki blokirajo ES module).

```bash
python -m http.server 8000
```
Nato odprite <http://localhost:8000>. Igra je na `game/index.html` in je vdelana v glavno stran prek iframe. Three.js se naloži iz jsDelivr CDN, zato je za 3D igro potrebna internetna povezava.

## Struktura

- `index.html` — semantična struktura spletne zgodbe.
- `css/site.css` — oblikovanje, odzivnost, fokus in reduced-motion pravila.
- `js/site.js` — navigacija, scroll progress, reveal in leno nalaganje igre.
- `game/index.html` — samostojen dokument igre.
- `game/css/game.css` — igralni zaslon, HUD, meniji in efekti.
- `game/js/main.js` — logika igre, boj, napredovanje in dogodki.
- `game/js/state.js` — centralno stanje igre.
- `game/js/engine.js` — Web Audio API, mute in povratni učinki zadetkov.
- `game/js/render.js` — konfiguracija Three.js rendererja in zmogljivostne nastavitve.
- `game/assets/` — ločene ilustracije stripov, brez Base64 v JavaScriptu.

## Odpravljene težave prve različice

- Odstranjen je bil večmegabajtni Base64 zapis celotne igre iz glavnega HTML-ja.
- Ilustracije so ločene v datoteke in jih igra nalaga po relativnih poteh.
- CSS in JavaScript glavne strani ter igre sta zunaj HTML dokumentov.
- Odstranjeno je skrivanje navigacijskih povezav z `nth-child`; mobilna navigacija je dostopen drawer.
- Reveal elementi so privzeto vidni; animacija se vključi kot progresivna izboljšava in spoštuje `prefers-reduced-motion`.
- Popravljene so dimenzije iframe/rendererja, omejen je pixel ratio in zmanjšana obremenitev na mobilnih napravah.
- Dodani so zvočni signali, stikalo za mute, učinek zadetka in bolj jasna navodila/cilj pred začetkom.
- Popravljeno je poimenovanje Askhariona v nogi (Askhariona).

## Arhitekturne odločitve

- Glavna zgodba in igra sta ločena dokumenta; iframe prepreči trke CSS/JS in izolira pointer-lock igralne kontrole.
- Igra uporablja ES module: `main.js` orkestrira igranje, `state.js` hrani stanje, `render.js` centralizira WebGL nastavitve, `engine.js` pa zvok in povratne učinke.
- Three.js je uvožen kot ES modul, ne prek globalne spremenljivke.
- Zvočni učinki se ustvarijo z Web Audio API šele po uporabnikovi interakciji; če zvok ni podprt, igra še vedno deluje.
- Scroll/reveal in leno nalaganje uporabljajo progresivno izboljšavo, zato je vsebina dostopna tudi brez animacij.

## Preverjanje pred oddajo

- Preveri `index.html` na 1440 px, prenosniku in telefonu.
- Preizkusi navigacijo samo s tipkovnico in način `prefers-reduced-motion`.
- V igri preizkusi začetek, tutorial, napad, magijo, ESC/pavzo, restart, zmago in poraz.
- Preveri konzolo brskalnika in omrežne zahteve za Three.js/Google Fonts.

Opomba: ta refaktor ohranja obstoječo bojno in zgodbeno logiko igre ter njene strip ilustracije. Zvočni učinki in feedback so dodani kot neodvisna plast; niso pogoj za igranje.
