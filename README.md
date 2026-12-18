# Persoonsgegevens

Een moderne, zwart-wit webapp om persoonsgegevens, een referent en foto’s van paspoort/ID en bankpas in te vullen. U ziet meteen een A4-voorbeeld en downloadt een scherpe, printklare pdf.

**Alles gebeurt in de browser.** Er is geen server, geen account en geen upload. Gegevens en foto’s verlaten dit apparaat niet.

## Lokaal starten

Vereist: Node.js 20 of nieuwer.

```bash
npm install
npm run dev
```

Open daarna [http://127.0.0.1:5173](http://127.0.0.1:5173).

Productieversie bouwen:

```bash
npm run build
npm run preview
```

## Wat u kunt doen

1. **Persoonsgegevens** invullen: voorletters, naam, adres, postcode en woonplaats, geboortedatum, geboorteplaats, BSN-nummer, paspoortnummer, IBAN en kledingmaat.
2. **Referent** invullen: naam, functie, telefoonnummer en wanneer diegene bereikbaar is.
3. **Bijlagen** toevoegen via slepen of een bestandskiezer:
   - kopie paspoort of ID, voorkant
   - kopie paspoort of ID, achterkant
   - foto van de bankpas  
   Elke foto kunt u 90° draaien of verwijderen.
4. Optioneel een subtiel diagonaal watermerk in KopieID-stijl over de ID-foto’s zetten. Standaard staat dit uit. De tekst is aanpasbaar, bijvoorbeeld `Kopie voor …` met de datum van vandaag.
5. Het **live A4-voorbeeld** bekijken. Op een breed scherm staat het naast het formulier; op een smal scherm wisselt u tussen Formulier en Voorbeeld.
6. Met **Download PDF** een vector-pdf maken. Tekst blijft selecteerbaar en scherp. Foto’s behouden hun verhouding.
7. Met **Wissen** alles leegmaken, na een bevestiging.

De pdf heeft twee pagina’s:

- Pagina 1: kop, persoonsgegevens in een tweekoloms raster en de referent.
- Pagina 2: bijlagen in kaders. Lege kaders blijven zichtbaar, tenzij u de lege bijlagenpagina uitzet en er nog geen foto’s zijn.

## Privacy

- Geen backend en geen externe formulierdienst.
- Foto’s worden alleen in het geheugen van het tabblad gelezen.
- Niets wordt in `localStorage` bewaard. Wissen, sluiten of vernieuwen maakt het formulier leeg.
- Het lettertype Inter staat lokaal in `public/fonts` en wordt niet bij een externe lettertypedienst opgehaald.

Gebruik deze app alleen voor uw eigen administratie. Deel een pdf met ID- of bankgegevens alleen als dat nodig is, en overweeg het watermerk op de ID-kopie.

## Techniek

- Vite, React en TypeScript
- [pdf-lib](https://pdf-lib.js.org/) voor een vector-pdf in de browser
- Inter, SIL Open Font License 1.1 (`public/fonts/OFL.txt`)

## Licentie lettertype

Inter is gemaakt door The Inter Project Authors en valt onder de SIL Open Font License 1.1.
