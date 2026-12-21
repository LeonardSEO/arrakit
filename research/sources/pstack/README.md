# Wat moet er mee?

De [officiële boom 0.15.51](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack) bevat 60 reguliere skills, waarvan 24 principes, 22 playbooks, de profielen comment-sicko en poteto-agent, scripts, [documentatie](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/docs) en drie afzonderlijke [Benny-skills](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/automations/benny). Van 643 bestanden zitten er 498 in statechart. Er zijn 20 .test.ts-bestanden. De upstreamlicentie is MIT © Lauren Tan. Controleer bij distributie ook alle ingesloten bronnen.

De lokaal geïnstalleerde map komt overeen met [LeonardSEO 1566fa0](https://github.com/LeonardSEO/pstack-for-codex/tree/1566fa0074ffa0a18f3a1293f91fcbd8846afb93/plugins/pstack-for-codex). [De pin](https://github.com/LeonardSEO/pstack-for-codex/blob/1566fa0074ffa0a18f3a1293f91fcbd8846afb93/upstream.json) verwijst naar de onderzochte officiële commit. De port voegt een [MIT-reviewskill uit Cursor Team Kit](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/cursor-team-kit/skills/thermo-nuclear-code-quality-review) toe. Totaal 61 directe skills en 3 ondersteunende Benny-referenties. Alle 64 lokale SKILL.md-bestanden zijn als bron gelezen. Het aantal in de README is verouderd.

**Besloten.** Arrakit gebruikt de officiële MIT-bronnen en de extra MIT-reviewskill. De [lokale aanvullende licentie](https://github.com/LeonardSEO/pstack-for-codex/blob/1566fa0074ffa0a18f3a1293f91fcbd8846afb93/plugins/pstack-for-codex/LICENSE-MITNC) bevat voor eigen bijdragen van LeonardSEO doorgeefvoorwaarden en een uitsluiting. §2(c) onderscheidt onafhankelijk gebruik van een zelfgekozen tool. De licentie is geen algemene MIT-toestemming. Voor exact de lokale bestanden én MIT is expliciete aanvullende toestemming nodig van de rechthebbende op die bijdragen. De gekozen route omvat alle 60 officiële skills, de extra MIT-reviewskill en 3 Benny-bronnen met eigen adapters. Die route vergt apart werk om het lokale gedrag te behouden.

**Lever compleet, laad op verzoek.** Plaats de directe skillmappen onder .agents/skills/. Behoud ook relatieve referenties, rechten, scripts, profielen, licenties en waar toepasselijk het runtimecontract ernaast. Houd Benny beschikbaar als referentie. Sluit deze boom uit van de appbuild, werkruimtedetectie en gewone testdetectie. Laat een aparte controle per bron de versie, hashes, koppelingen, aantallen en uitvoerbare bestanden toetsen. Bijwerken via een afzonderlijke beoordeelde wijziging. Geen netwerkacties, modelkeuze, hooks of cloudautomatisering tijdens installatie.

# Wat in de code thuishoort

Elke rij benoemt het bronbestand zonder het voorvoegsel principle-. De onderstaande indeling is een analyse voor het plan. In de extractiefase moet elke afzonderlijke norm een eigen vindplaats en conclusie krijgen, ook als meerdere normen op één controle uitkomen.

| Principe uit [skills](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/skills) | Eerste bruikbare ingreep en bewijs |
|---|---|
| model-the-domain | Maak onmogelijke toestanden onuitdrukbaar met varianten. Houd eenvoudige lokale data eenvoudig. |
| type-system-discipline | Onderscheid gelijkvormige ID’s, leid types af uit schema’s en test ontbrekende varianten met een negatieve compilerproef. |
| boundary-discipline | Valideer invoer op de grens. Houd transport en framework buiten het domein en toets dit in de graaf. |
| separate-before-serializing-shared-state | Gebruik één map per feature en per run. Alleen echte gedeelde mutatie vereist een schrijver of versiecontrole. |
| make-operations-idempotent | Vergelijk actuele en gewenste toestand. Test dubbel uitvoeren en hervatten na onderbreking op iedere schrijfstap. |
| build-the-lever | Bewijs één geval, automatiseer de handeling en draai dezelfde proef opnieuw. |
| encode-lessons-in-structure | Vervang een herhaalbare correctie door één technische controle en verwijder dubbele instructies. |
| test-behavior-not-implementation | Een fout in de uitkomst moet de proef breken. Een interne herstructurering met gelijk gedrag moet slagen. |
| prove-it-works | Lees de werkelijke uitkomst terug in een onafhankelijke stap. Verifieer ook de meetmethode. |
| explain-the-number | Leg beslisgrens en ruis vooraf vast, controleer of het werk is uitgevoerd en rapporteer spreiding en beperkende factor. |
| sequence-verifiable-units | Toon eerst een falende proef, daarna herstel. Controleer elke zelfstandig leverbare stap. |
| foundational-thinking | Kies datavorm, toegangspaden en isolatie vóór de implementatie. |
| minimize-reader-load | Signaleer doorgeeflagen en gedeelde mutatie. Laat bruikbaarheid beoordelen. |
| laziness-protocol | Eén eigenaar van elke beslissing. Beoordeel of een kleinere wijziging hetzelfde bereikt. |
| subtract-before-you-add | Detecteer dode exports en overtollige afhankelijkheden. Laat intentie beoordelen. |
| migrate-callers-then-delete-legacy-apis | Controleer interne afnemers na migratie. Voor publieke pakketten blijven versiecontracten gelden. |
| outcome-oriented-execution | Sta tijdelijke breuk alleen binnen een afgebakende migratie toe. Toets het eindresultaat volledig. |
| fix-root-causes | Reproduceer de verkeerde beslissing en controleer alle afnemers met dezelfde fout. |
| attack-the-premise | Na twee mislukte reparaties dezelfde aanname apart toetsen. |
| exhaust-the-design-space | Vergelijk bij een moeilijk omkeerbare keuze twee of drie gelijkwaardige proeven. |
| experience-first | Beoordeel de uitkomst als gebruiker, integrator en onderhoudende ontwikkelaar. |
| guard-the-context-window | Geef per taak relevante bronpaden en samenvattingen. Meet contextverbruik. |
| never-block-on-the-human | Laat omkeerbaar werk doorgaan binnen bevoegdheden. Beslissingen over rechten of publicatie blijven expliciet. |
| redesign-from-first-principles | Volg bij een fundamentele wijziging alle contracten, voorbeelden en afnemers. |

# Overige lokale skills

- **Ontwerp en herstel.** [architect](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/skills/architect) toetst eigenaarschap. typescript-best-practices legt de grens bij unknown, schema’s, exhaustiviteit en gecontroleerde constructie. [correct](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/skills/correct) zoekt na herhaling een algemene ingreep. blast-radius volgt indirecte afnemers. tdd vraagt een betaalbare gedragsreproductie. no-comments spaart onder meer licenties, openbare contracten en aantoonbare externe beperkingen. thermo-nuclear-code-quality-review levert beoordelingssignalen voor complexiteit en duplicatie.

- **Verificatie.** create-verification-skill en maintain-verification-skill dekken startsituatie, echte bediening, effecten, hercontrole, opruimen en drift. create-formal-verification-skill en maintain-formal-verification-skill koppelen een eigenschap aan concrete code en een foutvariant. statechart maakt tegenvoorbeelden en ongetoetste paden zichtbaar. show-me-your-work bewaart keuze, reden, tijd en bewijs. benchmark-checklist vraagt afwisselende prestatiemetingen. no-prose vergelijkt instructies blind met drie geïsoleerde herhalingen.

- **Coördinatie.** poteto-mode kiest een werkproces, poteto-help ontsluit het en setup-pstack past hostkeuzes toe. arena vergelijkt gescheiden uitwerkingen. swarm verdeelt schrijfrechten. interrogate moet bevindingen onafhankelijk reproduceren. figure-it-out legt het doel en mislukte hypotheses vast.

- **Uitleg.** how beschrijft actuele werking, why gebruikt historie, teach combineert beide. in-your-own-words, reframe en sharpen controleren achtereenvolgens bedoeling, terminologie en toetsbaarheid. technical-writing, unslop en bro helpen bij schrijven en vereenvoudigen. ketchup en ketchup-video tonen feitelijke voortgang en beschikbaar bewijs.

- **Persoonlijke context.** recall gebruikt toegestane historie, reflect stelt aanpassingen voor, automate-me maakt persoonlijke workflows op verzoek. Maak opslag van gesprekken geen voorwaarde om een app te bouwen.

- **Externe processen.** make-bot-ui vereist een geautoriseerde server. setup-benny, triage-issue-reports en reproduce-and-fix-issues behandelen respectievelijk toegang, deduplicatie en herhaalde reproductie. Lever ze inactief.

# Hostgedrag en overdraagbaarheid

De 61 lokale agentbestanden zetten impliciete aanroep uit. Het [Codex-contract](https://github.com/LeonardSEO/pstack-for-codex/blob/1566fa0074ffa0a18f3a1293f91fcbd8846afb93/plugins/pstack-for-codex/CODEX-RUNTIME.md#L13-L21) wijst naar een projectbestand. [setup-pstack](https://github.com/LeonardSEO/pstack-for-codex/blob/1566fa0074ffa0a18f3a1293f91fcbd8846afb93/plugins/pstack-for-codex/skills/setup-pstack/SKILL.md#L53), poteto-mode, arena en swarm bevatten ook Cursor-paden of specifieke modellen en opties. Test herkenning, werkelijk aangeroepen skill, ongewijzigde globale voorkeuren en begrijpelijk gedrag bij ontbrekende mogelijkheden per host. Zonder tweede onafhankelijke uitvoerder mag een zelfcontrole niet als onafhankelijke review tellen.

De [22 playbooks](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/skills/poteto-mode/playbooks) omvatten bouwen, bugfixes, meten, onderzoek, evals, onderbreken, hervatten, oplevering en opruimen. [Eval](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack/skills/poteto-mode/playbooks/eval.md) verlangt vooraf vastgelegde criteria, controle op gelekte informatie en telling van alle toegewezen runs. De watcher gebruikt Bun, Commander en gh. Andere helpers vragen Bash, TLC/Java of Lean. Houd die optioneel.

| Andere bron | Bruikbaar voor het ontwerp |
|---|---|
| [Officiële generator](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/scripts/generate-pstack-harness-trees.mjs) | Adapt één bron met driftcontrole voor hostuitvoer. |
| [Pstack Claude](https://github.com/michael-denyer/pstack-claude/tree/ef14a979d2c0769e98d11ec2d45ac0a41ceaea6c) | Adapt installatieproeven en Windows-hooks. Onderzoek Bun en aanvullende licenties vóór hergebruik. |
| [Portable Skills](https://github.com/pasevin/pstack-portable-skills/tree/74a304705e9cbf7921ce897af3e1d1ebf0e46aa7) | Reject als volledige bron. 55 skills en ontbrekende playbooks. |
| [T3 Pstack](https://github.com/chhoumann/t3-pstack/tree/5055ebb2ee86696634477f81e5d1204ed6996f4d) en [Pstack T3](https://github.com/mariusflorescu/pstack-t3/tree/cdb933132dad52ff1fc94e3d58648aa1435ce8cd) | Optional hostdetectie en tests op gegenereerde uitvoer. |
| [Open Pstack](https://github.com/ericlitman/open-pstack/tree/30383d5d8f5ed519fb80950d89485aaf4e782900) | Adapt één getypeerd register voor providers. Houd extra providers buiten de kern. |

## Aanvullende beoordeling

De [besluiten per bron](review.json) vullen [de 24 principes](principles.json) aan. Het oorspronkelijke veld `reviewed` in [de regelindex](instructions.jsonl) verwijst alleen naar de eerste beoordeling. Draai `node tooling/pstack-review.js --ledger` voor de gecombineerde dekking per document. De 3.307 vindplaatsen omvatten 138 regels uit de extra reviewskill van Cursor Team Kit. Van de 3.169 pstack-regels komen er 451 uit verwachte testuitvoer. De controle gebruikt [dezelfde officiële revisie](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack) en weigert een gewijzigde bronboom totdat de besluiten opnieuw zijn beoordeeld.
