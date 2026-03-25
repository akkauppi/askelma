# Porrasgeometrian hahmotin

Yhden sivun selaintyokalu portaan geometrian hahmottamiseen. Tyokalu ratkaisee puuttuvia arvoja tunnetuista lahtotiedoista, nayttaa yksinkertaisen kaavion ja varoittaa ei-kokonaislukuisesta askelmaaran tulkinnasta.

## Nykyinen kayttotarkoitus

Tyokalu sopii nyt sisaisen hahmotuksen, vaihtoehtojen vertailun ja nopean geometriatarkistuksen tueksi.

Sita ei pideta tassa vaiheessa yksinaisena lopullisen mitoituspaatoksen tai tuotantodokumentaation lahteena.

## Parametrien merkitys

- `Askelmien maara`: nousujen maara.
- `Nousu / askelma`: yhden nousun korkeus.
- `Etenema / askelma`: yhden eteneman syvyys.
- `Kulma`: askelmien johtoreunan kulma vaakatasoon nahden, eli `atan(nousu / etenema)`.
- `Vaakapituus`: etenemien yhteenlaskettu vaakaprojektio.
- `Korkeusero`: koko portaan pystykorkeus, eli `askelmien maara * nousu`.
- `Juoksupituus`: johtoreunalinjan pituus.

## Paattyy nousuun

`Paattyy nousuun` tarkoittaa, etta ylin taso toimii viimeisena askelpintana eika viimeista erillista etenemaa ole.

Tassa tilassa:

- `etenemien maara = askelmien maara - 1`
- `vaakapituus = (askelmien maara - 1) * etenema`
- `korkeusero = askelmien maara * nousu`
- `juoksupituus = hypot((askelmien maara - 1) * nousu, (askelmien maara - 1) * etenema)`

Tarkeat invarianssit:

- jos `askelmien maara + nousu + etenema` pysyvat samoina, `korkeusero` ei muutu
- samassa tilanteessa `kulma` ei muutu
- `vaakapituus` ja `juoksupituus` lyhenevat

## Solverin logiikka

Solverissa on kaksi paalinjaa:

- suora yksikasitteinen ratkaisu tunnetuille minimiyhdistelmille
- iteratiivinen taydennys osittaisille tapauksille

Keskeiset apufunktiot:

- [solver.js](/home/antti/porraslaskin/solver.js): laskennan ydintoiminnot
- [model.js](/home/antti/porraslaskin/model.js): kenttamalli ja formatterit

## Tuetut minimiyhdistelmat

Tyokalu ratkaisee portaan taydellisesti monista 3 parametrin yhdistelmista, kun ratkaisu on yksikasitteinen.

Tunnettuja toimivia perheita:

- `askelmien maara + nousu + etenema`
- `askelmien maara + nousu + kulma`
- `askelmien maara + etenema + kulma`
- `askelmien maara + nousu + juoksupituus`
- `askelmien maara + etenema + juoksupituus`
- `askelmien maara + kulma + juoksupituus`
- `nousu + etenema + juoksupituus`
- `nousu + etenema + vaakapituus`
- `nousu + etenema + korkeusero`

Kaikki 3 parametrin yhdistelmat eivat ole yksikasitteisia. Esimerkiksi:

- `nousu + etenema`
- `askelmien maara + nousu`
- `askelmien maara + etenema`
- `juoksupituus + kulma`

## UI-logiikka

- Syottokentissa naytetaan vain kayttajan itse antamat arvot.
- Johdetut arvot naytetaan yhteenvedossa.
- Yhteenvedon kortit merkitsevat arvon tilan: `Syote`, `Laskettu`, `Varoitus`, `Ristiriita`.
- Kun porras on ratkaistu ilman varoituksia tai ristiriitoja, muut tyhjat kentat harmaantuvat.
- Syotetyissa kentissa on `x`-painike yksittaisen syotteen tyhjentamiseen.
- Yhteenvedon `Kayta syotteena` -painike ilmestyy vain, jos sovellus pystyy paattelemaan turvallisesti minka aiemman syotteen voi vapauttaa ilman etta ratkaistu porras muuttuu.

Keskeiset UI-funktiot:

- [app.js](/home/antti/porraslaskin/app.js): DOM- ja tilanhallinta
- [diagram.js](/home/antti/porraslaskin/diagram.js): SVG-piirto

## Varoitus ja ristiriita

- `Varoitus`: syotteet implikoivat ei-kokonaislukuisen askelmaaran. Tassa tilanteessa yhteenveto nayttaa myos lasketun murtoaskelmaaran.
- `Ristiriita`: syotteet ovat aidosti geometrian kanssa ristiriidassa.

Tyypilliset varoitusperheet:

- `korkeusero + nousu`
- `vaakapituus + etenema`
- `juoksupituus + nousu + etenema`

## Korjaa lahimpaan

Kun varoitus johtuu ei-kokonaislukuisesta askelmaarasta, yhteenvetoon tulee `Korjaa lahimpaan` niille kayttajan syottamille arvoille, joille voidaan laskea lahin ehja vaihtoehto.

Tama on testattu seka normaalitilassa etta `Paattyy nousuun` -tilassa.

## Testaus

Projektissa on automaattinen regressioskripti:

```bash
node solver-regression.js
```

Se tarkistaa:

- 3 ja 4 parametrin kombinaatioauditin molemmissa tiloissa
- tunnettuja valideja permutaatioita
- ei-kokonaislukuiset askelmaaravaroitukset
- `Korjaa lahimpaan` -polut
- aidosti mahdottomat geometriat
- `Paattyy nousuun` -tilan invarianssit

Lisaksi voi ajaa:

```bash
node --check app.js
```

## Viimeisin tunnettu tila

Viimeisin regressioajo onnistui:

```bash
node solver-regression.js
solver-regression: ok
```

## Tunnetut rajat ja avoimet riskit

- Tyokalu ei tarkista rakennusmaarayksia tai ergonomiasaatioita.
- Solverilla ei ole erillista ulkoista referenssilaskentaa vertailuun.
- Testit kattavat laajan joukon tunnettuja tapauksia, mutta eivat viela kaikkea mahdollista syoteavaruutta tai kaikkia pyoristysreunatapauksia.
- Tyokalua kannattaa kayttaa geometrian hahmotukseen ja sisaisiin luonnoksiin, ei yksinaisena lopullisena totuutena.
