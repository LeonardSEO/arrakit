# De vijf titels hebben overlap

Voor alle vijf titels is een transcript gevonden en zijn beelden op relevante momenten bekeken. Bij ontbrekende oorspronkelijke links is gekoppeld op titel, presentator, gesproken inhoud en getoonde beelden. Watch kreeg bij YouTube een aanmeldcontrole. Er zijn geen inloggegevens gebruikt. De ondertiteling kwam uit openbare transcripties en de YouTube-speler. Watch kon twee openbare X-opnamen wel rechtstreeks indexeren, inclusief OCR. De notities zijn samenvattingen met vindplaatsen. Automatische ondertiteling vervormt onder andere eigennamen.

| Gevraagde titel | Herkomst en bewijskracht |
|---|---|
| [All Code Is Slop (Except Mine)](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=122s) | [AI Engineer](https://ai.engineer/code/2026/talks/lauren-tan), [156 ondertitelregels](https://talks.tomv.uk/transcripts/O_zcc6Xl12g) en [50 gepubliceerde beelden](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html). De beelden zijn afzonderlijk vergeleken met de tijdlijn. |
| [How Cursor Turned AI Agents Into Better Engineers](https://maven.com/p/e23d9c/how-cursor-turned-ai-agents-into-better-engineers) | Workshop met Colin Matthews. [YouTube-opname](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=2840s) met complete Engelse automatische ondertiteling en het contract in beeld. |
| [LIVE met Matt Pocock](https://www.youtube.com/watch?v=MN9dGgmLyso) | Actuele YouTube-ondertiteling en controle van de interviewsituatie. [Eerder archief](https://github.com/pySam1459/software-factory-notes/tree/b1390dc82c1ac4e9e02df1330ad1cc923e47fd11/poteto-advice/raw/transcripts). Tijdcodes van afgeleide uploads wijken af. |
| [Lauren Tan AI Agent Development Workflow](https://www.youtube.com/watch?v=OLYuAekOBeA) | Tech Bridge, 11:36. Engels automatisch transcript, Koreaans beeld en [hoofdstukoverzicht](https://pogovet.com/youtube/lauren-tan-ai-agent-development-workflow). De opname rond 05:51 toont Pocock en Tan. De voice-over is een interpretatie. |
| [How I Merged 1000 PRs in a Month](https://tobysguide.com/episodes/2026-08-24-lauren-tan-1000-prs-with-agents/) | [Gekoppelde X-opname](https://x.com/Michaelzsguo/status/2092578668316864525) met eigen ondertiteling, 11 geselecteerde Watch-beelden en gerichte inspectie op 41:10, 45:54 en 47:20. Dezelfde workshop, met hetzelfde gesprek, nagenoeg dezelfde duur en hetzelfde tldraw-scherm op 47:20. |
| [Aanvullende eigen voordracht van Lauren](https://x.com/poteto/status/2102050467505430555) | 38:02. Watch met ondertiteling en 10 geselecteerde beelden, aangevuld met een dichte reeks rond 29:16–29:23. Hier staan technische details die Lauren nauwelijks uitspreekt. |

# All Code Is Slop

| Tijd en bron | Wat wordt gezegd of getoond | Gevolg voor het plan |
|---|---|---|
| [02:03–02:59](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=123s) · [slide 9](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html#s9) | Vijf lagen. Bovenaan API-ontwerp en architectuur. Daarna lint, types, compiler, tests en CI. Dan formele en runtimeverificatie, tekst en menselijke review. De kostenpijl wijst naar beneden. | Besteed de meeste ontwerptijd bovenaan. Houd menselijke review voor overgebleven risico’s en wijziging van de controles zelf. |
| [03:01–04:51](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=181s) | Een bestaand noodverband wordt het volgende voorbeeld. | Voorkom nieuwe gevallen en verwijder oude voorbeelden. |
| [05:00–05:25](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=300s) · [slide 18](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html#s18) | Intern clientframework voor Electron met één map per feature en strikte imports. | Vertaal naar het web. Elektronische procesgrenzen zijn geen vereiste voor een browserapp. |
| [05:26–06:02](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=326s) | Complexe API’s vereenvoudigen. Het expliciete verbod op direct useEffect in productcode en de smalle uitzondering binnen Dune-API’s komen op [05:52](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=352s). | Verbied directe productaanroepen. Alleen beoordeelde adapters mogen synchroniseren. |
| [06:10–06:46](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=370s) · [slide 21](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html#s21) | Main en renderer importeren elkaar ook voor types niet. Gemeenschappelijke types staan apart. Een graaf plus lint bewaakt de grens. | Leg per grens expliciet vast welke type-imports legaal zijn. |
| [06:56–08:12](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=416s) · [slide 23](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html#s23) | Een timer voor een flikkering belandt in gedeelde code. De slide toont 183 timers. Commentaar verdedigde de omweg. | Test de oorzaak, isoleer de tijdbron en geef een werkend alternatief. |
| [08:20–09:23](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=500s) | Grok Bot schrapt vrijwel alle comments en geeft hersteladvies via lint. | Bepaal uitzonderingen voor wettelijke kennisgevingen en echte externe beperkingen. Geen algemene React-eis. |
| [09:40–10:37](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=580s) · [slide 28](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html#s28) | Review verschuift naar bewijs. Kaart vertelt wat bestaat, waar en hoe het slaagt. CLI bedient de app. | Scheid bediening van de onafhankelijke verwachting. |
| [10:50–11:45](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=650s) | TLA+ bij meldingen op meerdere apparaten, Lean bij virtualisatie, Bombadil voor UI-eigenschappen. Experimenteel. | Pas toe op een benoemd risico. fast-check is een eigen keuze. |
| [11:51–12:22](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=711s) | Het genoemde aandeel van 70% komt uit de ervaring van Cindy Sridharan. Lauren herkent een hoog aandeel. | Meet tokens voor verificatie afzonderlijk. Geen streefpercentage. |
| [12:54–13:18](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=774s) | Statechart visualiseert toestanden voor de gebruiker. | Toon ontbrekende paden naast browserbewijs. |
| [13:32–14:51](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=812s) · [slide 40](https://shared.btbytes.com/2026/all-code-is-slop-except-mine.html#s40) | Ongeveer 11.000 team-PR’s, circa 0,5% teruggedraaid. De slide hanteert commits als noemer. | Zelfrapportage. Terugdraaiingen zijn geen regressiemeting en bewijzen geen causaal effect. |
| [15:11–16:44](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=911s) | Eerst de code en de controle verbeteren. Pas daarna processen automatisch starten. | Geen automatische merges of externe triggers als gevolg van installatie. |

# Wat op Laurens scherm staat

**[Workshop 41:10, 45:54 en 47:20](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=2840s).** Het contract bevat vijf eisen. De gebruikelijke route vraagt de minste beslissingen. De omgeving weigert ongeoorloofde afhankelijkheden. Eén partij schrijft elke duurzame waarde. Nieuw werk past in nieuwe bestanden. Een uitzondering is klein, zichtbaar en wordt als architectuurwijziging beoordeeld. Het framework importeert de toepassing nergens. Deze claims zijn rechtstreeks zichtbaar. Een gist kan dezelfde tekst overnemen zonder een tweede onafhankelijke bron te zijn.

**[Eigen voordracht op X](https://x.com/poteto/status/2102050467505430555).** Alle tijden hieronder horen bij die versie. De korte overgang tussen slides verandert wat als rechtstreeks gedocumenteerd geldt.

| Tijd in de opname | Visuele waarneming |
|---|---|
| 10:09–11:41 | De kaart geeft context. Een CLI levert bediening en bewijs. Een aparte routine onderhoudt de kaart. |
| 17:45 en 26:20 | Eerst de codebase, dan automatische controles. Verwijder technische schuld, houd één conventie en controleer herhaling. |
| 27:00 | Vijf rollen. Feature bezit de productmap. Entrypoint opent één view. Transcript card is een specifieke bijdrage aan een gesprek. Client beheert lokale data en commands. Host beheert duurzaam gedrag. |
| 27:55 | Navigatie bevat links. De UI gebruikt een client. Getypeerde communicatie en gedeelde types scheiden de processen. |
| 29:16,7 | De view roept een command aan. De client bewaart intentie en sleutel. De adapter vertaalt. De host verwerkt één keer. Geordende events leiden tot een bijgewerkte momentopname. Verouderde pogingen verliezen. |
| 29:17,4 | Onder features/reports/ staan workspace/entrypoint.ts, view.tsx en optionele loading.tsx en error.tsx. index.ts is de publieke ingang voor andere features. Vite ontdekt gereserveerde namen. Bij de start bevriest één catalogus. De view laadt bij eerste gebruik. |
| 29:19,5 | Types en exports, controles bij build en start, lint en tests vullen elkaar aan. Voorbeelden zijn dubbele ID’s, ontbrekende views, verkeerde paden, ruwe RPC, timers, effecten en bestandsgroei. De diagnose wijst naar de geldige eigenaar of API. Geen concrete numerieke bovengrens zichtbaar. |
| 29:20,7 | De client schrijft de selectie, de feature leest. Navigatie en querycache mogen die niet afzonderlijk bijhouden. Twee agents voegen reports en settings toe zonder gedeelde registratiewijziging. |
| 29:23–29:35 | React leest hooks, een store beheert de lokale kopie, het gedeelde contract beschrijft argumenten en fouten en de host bezit duurzaam gedrag. Retries en transport horen buiten de component. |

# Wat de gesprekken toevoegen

- [Workshop 12:19–14:37](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=739s) toont bij 13:24 de Glass feature map met beginvoorwaarden en bedieningsafspraken. [21:18–24:00](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=1278s) introduceert vooraf opgestelde beoordelingscriteria en een onafhankelijke beoordelaar. [41:26–42:15](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=2486s) gaat over useEffect en commentaar. [44:45–48:48](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=2685s) laat de grenzen, featuremappen en het verschil tussen afdwingbare en zachte regels zien. [50:06](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=3006s) zet terugkerend reviewwerk om in controles.

- [Pocock 30:10–31:18](https://www.youtube.com/watch?v=MN9dGgmLyso&t=1810s) bevestigt discovery uit featureroots. [44:52–45:23](https://www.youtube.com/watch?v=MN9dGgmLyso&t=2692s) behandelt samenhangende meldingen. [53:56–56:48](https://www.youtube.com/watch?v=MN9dGgmLyso&t=3236s) bespreekt terugkijken en moeilijk omkeerbare wijzigingen. Kies review op risico en verifieerbaarheid.

- [Tech Bridge 01:14–03:56](https://www.youtube.com/watch?v=OLYuAekOBeA&t=74s) koppelt observatie aan herhaalbare tools. [04:35–06:19](https://www.youtube.com/watch?v=OLYuAekOBeA&t=275s) gebruikt het interview voor mapconventies. [08:06–10:37](https://www.youtube.com/watch?v=OLYuAekOBeA&t=486s) gaat over groeperen en steekproeven. Gebruik de primaire fragmenten voor definitieve toeschrijving.

# Aanvullende publicaties

[Lauren over React en StyleX](https://x.com/poteto/status/2089227731305464150) laat gerichte handmatige memoization toe. [Haar ontwerp vanuit een tutorial](https://x.com/poteto/status/2097732320606507506) ondersteunt een korte standaardroute. [De piramide op X](https://x.com/poteto/status/2111133080526495985) groepeert anders dan de talk. [Pstack en verificatie](https://x.com/poteto/status/2094457600259842065), [structurele correcties](https://x.com/poteto/status/2090546476464451907), [interviewindex](https://poteto.fyi/en/interviews) en [React Compiler 1.0](https://react.dev/blog/2025/10/07/react-compiler-1) dienen ieder een ander doel. Houd de oorspronkelijke indeling per bron intact. De acht beslisstappen zijn de uitwerking van Arrakit.
