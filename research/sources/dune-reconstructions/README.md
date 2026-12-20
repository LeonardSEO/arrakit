# Wat onafhankelijk is bevestigd

De [workshop op 47:20](https://www.youtube.com/watch?v=ONeM6YDmvqA&t=2840s) en [Laurens eigen voordracht op 29:16–29:23](https://x.com/poteto/status/2102050467505430555) bevestigen één schrijver, gereserveerde bestandsnamen, een publieke ingang, automatische ontdekking, luie views en beoordeling van uitzonderingen. De teksten hieronder blijven reconstructies. Geen van deze openbare projecten bewijst hoe de interne broncode van Dune precies werkt.

# De oorspronkelijke vijf aanknopingspunten

1. **Dune Architecture Reconstruction.** De [gist van Cantue35](https://gist.github.com/Cantue35/6bc5b6a3c8f04fdaa1d8501afc5272c7) en [kortere weergave van michaelaflores](https://gist.github.com/michaelaflores/5bfed43ea91f89f425be0915c025d2d6) beschrijven hetzelfde contract. Gebruik de beelden als bewijs. Geen toestemming voor teksthergebruik vastgesteld.

2. **[Agent Ready](https://github.com/RayFernando1337/agent-ready/tree/22e71b0).** Adapt de inventaris per invariant met huidige controle, sterkste haalbare controle, tegenvoorbeeld en geslaagde proef. Het eigen check.sh toetst de distributie van de skill. Geen expliciete licentie gevonden.

3. **[Dune Contract](https://github.com/RayFernando1337/agent-ready/blob/22e71b0/references/dune-contract.md)** valt binnen Agent Ready. De vijf principes zijn zichtbaar in de workshop. CODEOWNERS als invulling is een aanbeveling van de reconstructie.

4. **[Korallis Skills Collection](https://github.com/korallis/skills-collection/tree/325fd07/scaffolding).** Adapt scaffolding en pakketexports. Python met standaardbibliotheek en patroonherkenning. Een foutieve root kan groen lijken als geen modules gevonden worden. Controleer bronbereik apart. MIT en NOTICE voor de oorspronkelijke scaffolding. Geen gerichte tests van deze controle gevonden.

5. **[How to Build a Software Factory](https://www.benclmnt.com/slides/software-factory-talk/).** Waarschijnlijke match op titel. Bennett Clement past de piramide toe op een bestaande codebase. Adapt door overtredingen individueel te herkennen. Een lijst die één nieuw probleem compenseert met één verwijdering voldoet niet.

# Aanvullende voorbeelden

| Project | Onderzochte techniek, beperking en voorstel |
|---|---|
| [poteto-kit](https://github.com/epistex-dev/poteto-kit/tree/7d0e29008d567d6f2516771a1cf6e980dab80958/example) | Adapt als eerste vergelijkingsproef. MIT, push 3 november 2026. React 19, Vite, TypeScript, ESLint, Dependency Cruiser, playwright-core, node:test en 56 fixturemappen. Toetst schrijfrechten, effectaliassen, bewijs-ID’s en hersteladvies. [Discovery](https://github.com/epistex-dev/poteto-kit/blob/7d0e290/example/src/framework/discover.ts) importeert alles direct. [Dekking](https://github.com/epistex-dev/poteto-kit/blob/7d0e290/example/scripts/verify-coverage.ts) leest Markdown met regex. Gebruik kleine metadata, luie views en een uitvoerbaar typecontract. |
| [Marram](https://github.com/raresportan/marram/tree/a4c5303/packages/marram) | Adapt verschilcontrole op beleid, tests en kaarten. MIT, Node ≥22.19, React, TypeScript en Playwright als peers, node:test. guard-diff retourneert altijd succes. Test dat de verplichte controle daadwerkelijk faalt. |
| [Dunst](https://github.com/drsh4dow/dunst/tree/64ca8ba/templates) | Adapt stabiel gesorteerde routes en driftcontrole. MIT, Bun, Nx, Dependency Cruiser, Oxlint en ast-grep. Fixtures in drie talen. Houd gedeelde gegenereerde uitvoer buiten Git. |
| [K-pi](https://github.com/korallis/K-pi/blob/c2b3920/test/dune-fixtures.test.ts) | Adapt één geldige en twaalf ongeldige fixtures met onder meer grensoverschrijdingen en te vroege extractie naar shared. MIT. |
| [Kotlin en Angular](https://github.com/ruufimon/agent-friendly-architecture/blob/871fe15/docs/GUARDRAILS.md) en [.NET Roslyn](https://github.com/tobiasesquivel/full-stack-template/tree/e58e7a8/dune) | Reimplement de tests voor dubbele scherm-eigenaren en ontbrekende doelen. Houd gedocumenteerd, afgedwongen en bewezen apart. Geen expliciete licenties gevonden. |
| [Agent Kanban](https://github.com/zonuko/agent-kanban/blob/277c1d7/tools/eslint-plugin-slop-guard/index.mjs) | Reimplement effect- en timerdiagnostiek. Naamherkenning alleen mist aliassen en kan lokale gelijknamige methodes raken. Geen expliciete licentie gevonden. |
| [feature-map](https://github.com/nicoliniyo/feature-map/tree/93b2ec0/evals) | Adapt vijf gepaarde scenario’s met verborgen beoordeling. MIT. De auteur meldt beter bewijs bij gelijke taakslagingskans. Meet die uitkomsten apart. |
| [Touch Grass](https://github.com/Brgraul/touch-grass/tree/b4495a0) | Optional ideeën voor TypeScript. Veel omgevingsafhankelijkheden. Geen expliciete licentie gevonden. |

# Zoekdekking en onzekerheid

GitHub-repository’s, README’s, code, Gists, X, HN via Algolia, npm en technische publicaties zijn doorzocht op combinaties van Dune, Lauren Tan, poteto, Grok Bot, pstack, architectuur en lint. Zes GitHub-codezoekopdrachten leverden samen 181 unieke kandidaten op, inclusief afgeleiden en irrelevante treffers. Twintig relevante repositories zijn tijdelijk gekloond. Geen bruikbare directe zoekrespons van Reddit en geen extra verifieerbare match via de externe index. Dit is geen uitputtende lijst van alle publieke pogingen.

Aanvullend zijn het [AI Engineer-profiel](https://ai.engineer/speakers/lauren-tan), [Laurens uitleg over structurele grenzen](https://x.com/poteto/status/2078527882499150286), [haar opmerking over automatisering](https://x.com/poteto/status/2118613050462728659) en de [bronindex](https://poteto.fyi/en/sources/) relevant. De omschrijving ‘Engineering techniques publication’ identificeert zonder oorspronkelijke link geen unieke publicatie. Bewaar die aanduiding als open bronvraag.

**Hergebruik.** Er is geen externe implementatie in de template geplaatst. Voor daadwerkelijke overname moeten per onderdeel de precieze revisie, rechten, kennisgevingen, afhankelijkheden, laatste activiteit en uitgevoerde proeven worden vastgelegd. Zie ook [GitHubs richtlijnen over hergebruik](https://docs.github.com/en/get-started/learning-to-code/reusing-other-peoples-code-in-your-projects).
