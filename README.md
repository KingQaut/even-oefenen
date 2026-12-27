# Even Oefenen

Klassenspellen voor Nederlands A1/A2, met drie spellen: **Maak de kop af**, **Grammatica** en **De of het?**
(zie verderop).

In Maak de kop af toont de docent een krantenkop met één woord weg;
studenten typen op hun telefoon welk woord er mist. Daarna verschijnen alle antwoorden
naast het echte woord.

## Starten

Nodig: Node.js 18 of nieuwer. Er zijn geen andere installaties nodig.

```bash
node server.js
```

- Docent: `http://localhost:3000/docent`
- Studenten: scannen de QR-code op het docentscherm (of openen de site en typen de code)

## Online zetten

Studenten moeten de site op hun telefoon kunnen bereiken. Zet de map daarom op een
hostingdienst die Node.js draait (bijvoorbeeld Render, Railway of Fly.io):
startcommando `node server.js`, de poort komt uit de variabele `PORT`.
Alleen de docent heeft daar een account nodig; studenten niet.

## Goed om te weten

- Kamers staan alleen in het geheugen van de server. Na een herstart van de server
  begint de docent een nieuwe kamer; de voorbereide koppen blijven bewaard in de
  browser van de docent.
- De QR-code gebruikt het adres waarop de docent de pagina zelf heeft geopend.
- `public/qrcode.js` is de bibliotheek qrcode-generator van Kazuhiko Arase (MIT-licentie).

## Nieuws ophalen

Op de docentpagina haalt de knop **Haal nieuws op** de koppen van vandaag op uit een
RSS-bron (standaard de openbare feeds van de NOS). De docent klikt de koppen aan die in
het spel komen. Twee filters staan standaard aan: alleen korte koppen, en zwaar nieuws
verbergen (een eenvoudige woordenlijst, niet waterdicht).

Andere bronnen instellen kan met de omgevingsvariabele `NEWS_FEEDS`, bijvoorbeeld:

```bash
NEWS_FEEDS='{"eigen":{"label":"Mijn bron","url":"https://voorbeeld.nl/rss"}}' node server.js
```

## Grammatica

Op de docentpagina kiest de docent bovenaan **Grammatica** in plaats van Maak de kop af.
De docent kiest een onderwerp en het aantal zinnen (3 tot 10). Onder de onderwerpen staat
een korte uitleg om eerst aan de klas te vertellen; tijdens het spel staat die achter de
knop **Uitleg**.

- Er zijn elf A1-onderwerpen: werkwoorden, woorden en zinnen.
- Per zin vullen de studenten één of twee woorden in. De opdracht staat boven het antwoordveld.
- De docent ziet wie al heeft geantwoord. Als iedereen klaar is, wordt de teller groen
  en licht de knop op. Geluid kan aan met het vinkje (standaard uit).
- Bij de onthulling ziet alleen de docent alle antwoorden met namen. Een student ziet
  alleen het eigen antwoord, het goede antwoord en de regel.

De onderwerpen staan in `grammar/topics.js`, de zinnen per onderwerp in `grammar/<onderwerp>.json`.
Ze zijn automatisch gemaakt (met Claude). Controleer ze na elke wijziging met:

```bash
npm run check
```

## De of het?

De docent kiest een thema en de tijd (30, 60 of 90 seconden). Na 3, 2, 1 ziet elke student
steeds een woord en tikt op **de** of **het**. Iedereen speelt in eigen tempo en in een eigen
volgorde. Een fout kost tijd, omdat het goede antwoord dan langer blijft staan.

- Tijdens het spel ziet de docent hoeveel woorden iedereen heeft gedaan.
- Na afloop toont het docentscherm de top 3 en de moeilijkste woorden van de klas. Andere
  scores staan er niet bij. Een student ziet de eigen score en de eigen foute woorden.

De woorden staan in `grammar/de-het.json` en zijn automatisch gemaakt (met Claude).
`npm run check` controleert ze op dubbele woorden, maar niet of **de** of **het** klopt.
