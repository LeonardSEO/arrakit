# Wat is aan Lauren toe te schrijven?

De [publieke lijst van poteto](https://github.com/poteto?tab=repositories) telde op 20 december 2026 59 eigen repositories en 27 forks. Bij 58 eigen repositories was de bestandsboom beschikbaar. Ember-gsg was leeg. De padcontrole leverde bij 38 eigen projecten treffers op. Er zijn 40 package-manifests uit 33 projecten bekeken en tien projecten tijdelijk gekloond. Geen upstreamtests uitgevoerd.

**Het meest bruikbare voorbeeld is [verification-skill-example](https://github.com/poteto/verification-skill-example/tree/d5abe70d0d8c671672b6cef4069363f26c488feb).** Voor de fictieve Atlas-app staan er 34 gedragskaarten met een [index](https://github.com/poteto/verification-skill-example/blob/d5abe70d0d8c671672b6cef4069363f26c488feb/.cursor/skills/verify-atlas/references/features/README.md). De besturing ontbreekt bewust. Beschrijf alle relevante ingangen, handelingen en valkuilen. Controleer eerst of de juiste build met bruikbare data draait. Controleer ook annuleren, leeg, fout, persistentie en een reis over meerdere onderdelen. Reimplement de eigen driver en het schema. Geen expliciete licentie aangetroffen.

**[Noodle](https://github.com/poteto/noodle/tree/82d2921c52370f23f29086de81ccfb600939c037/ui) is een concreet React-voorbeeld.** MIT, laatste push in de inventaris 19 maart 2026. Persoonlijke commits tonen [React Compiler](https://github.com/poteto/noodle/commit/75517633cba57ce704b476451fbcbda2ffb3f5a6), [strict TypeScript, Oxlint en Oxfmt](https://github.com/poteto/noodle/commit/a38b5dbbc3efcec356b5b4050545a19fb7fb8161) en [uitsluiting van gegenereerde routercode](https://github.com/poteto/noodle/commit/ed08cd9d39b49568b0d96fafddf9a00bd33f4f24). De UI gebruikt React 19, Vite, Tailwind, TanStack Query en Router, Testing Library en Vitest. De [lintconfiguratie](https://github.com/poteto/noodle/blob/82d2921c52370f23f29086de81ccfb600939c037/ui/.oxlintrc.json) schakelt diverse complexiteitsgrenzen uit. De UI telt tien directe useEffect-aanroepen, onder meer bij [WebSocket-synchronisatie](https://github.com/poteto/noodle/blob/82d2921c52370f23f29086de81ccfb600939c037/ui/src/routes/__root.tsx#L58-L62). Dat maakt dit een eigen voorbeeld met andere beperkingen dan Dune.

**Adapt de proeven.** [Grensvalidatie](https://github.com/poteto/noodle/blob/82d2921c52370f23f29086de81ccfb600939c037/brain/principles/boundary-discipline.md), [verouderde HTTP-data na een WebSocket-update](https://github.com/poteto/noodle/blob/82d2921c52370f23f29086de81ccfb600939c037/ui/src/client/snapshot-freshness.test.ts) en [de herstelmeldingen in het Go-script](https://github.com/poteto/noodle/blob/82d2921c52370f23f29086de81ccfb600939c037/scripts/lint-arch.sh) zijn bruikbare patronen. De [CI](https://github.com/poteto/noodle/blob/82d2921c52370f23f29086de81ccfb600939c037/.github/workflows/test.yml) toetst drift in gegenereerde skills. De UI-build daarin roept de afzonderlijke UI-lint, Vitest en typecheck niet aan.

**[Brainmaxxing](https://github.com/poteto/brainmaxxing/tree/ec4d8e43dee639d6f5d94aed3ca16af7b298ecfc) en [How](https://github.com/poteto/how/tree/b1ef42969ea7a2bb50aa26c2480274828a0385e7)** zijn MIT. Het eerste heeft 16 principes, zes skills en Claude-hooks. Het tweede laat een ontwerp eerst uitleggen en daarna bekritiseren. Optional als bron voor reflectie. Vermijd dubbeling met pstack en automatische opslag van gesprekken.

**[Hiring Without Whiteboards](https://github.com/poteto/hiring-without-whiteboards/blob/cd113af70fca95241cffe8ac7bfb3fd6d40bef9d/.github/workflows/node.js.yml)** controleert Markdown en links afzonderlijk. De [eigen Remark-regel](https://github.com/poteto/remark-lint-hiring-without-whiteboards-links/blob/5148f4c6fef6e03c48f19e533a40ba2482fca38d/lib/item-link.js) gebruikt de syntaxboom en levert hersteladvies. [Tape](https://github.com/poteto/remark-lint-hiring-without-whiteboards-links/blob/5148f4c6fef6e03c48f19e533a40ba2482fca38d/test.js) toetst twee geldige en zeven ongeldige invoeren. MIT in package.json, unified-lint-rule, unist-util-visit en Babel 6 uit 2017. Reimplement deze testvorm voor kaarten en bronnen.

Ook relevant zijn [haar artikel over type narrowing](https://www.no.lol/2019-12-27-type-narrowing/) en [validated-proxy](https://github.com/poteto/validated-proxy) voor controles vóór mutatie. Een [reproductie met Next.js](https://github.com/poteto/react-compiler-styled-jsx/commit/59823742864c6a087cf689fa5ee3db06c8bc0bdb) bewijst geen algemene stackvoorkeur.

# Bijdragen binnen organisaties

| Bron | Commits op auteur | Eigen PR’s | PR’s van anderen met review | Eigen issues | Eigen discussies |
|---|---|---|---|---|---|
| react/react inclusief Compiler en Hooks | 819 | 567 | 225 | 1 | 0 |
| react/react-native | 5 | 2 | 0 | 0 | 0 |
| reactjs/react.dev | 68 | 75 | 20 | 0 | 0 |
| cursor/plugins | 180 | 191 | 5 | 0 | 0 |

De GitHub-zoekindex en GraphQL-selectie leverden 265 unieke niet-lege reviews en inlinecommentaren op. Maximaal 40 reviews per PR en 20 opmerkingen per review. Relevante treffers inhoudelijk onderzocht. Verwijderd of niet-geïndexeerd werk valt buiten de telling. De eigenaar van een repository, de auteur van een commit en de reviewer zijn afzonderlijke rollen.

- [React-review op diagnostiek](https://github.com/react/react/pull/33296#discussion_r2096445114) ondersteunt een stabiele foutcategorie en aparte variabele context. [Negatieve invoer](https://github.com/react/react/pull/33089#discussion_r2071848859), [uitvoerbare voorbeelden](https://github.com/react/react/pull/34557#discussion_r2373154803) en [invarianten](https://github.com/react/react/pull/33045#discussion_r2069030190) geven concrete vereisten voor de testset.

- [Benchmark](https://github.com/react/react/pull/33074#discussion_r2069544521) en [cachegebruik](https://github.com/react/react/pull/34176#discussion_r2288975596) vragen bewijs van de werkelijke winst. [Ongebruikte opt-outs](https://github.com/react/react/pull/30721) en [presets](https://github.com/react/react/pull/34757) ondersteunen terugdringen van oude uitzonderingen en scheiding van experimentele regels.

- [useMemo zonder return](https://github.com/react/react/pull/33990) en [use in try/catch](https://github.com/react/react/pull/34040) wijzen richting bestaande diagnostiek. [Het post-await-geval](https://github.com/react/react/pull/36734) onderscheidt gegarandeerde en conditionele overgangen. Neem zulke bijna-gelijke gevallen op in de tests.

- Vergelijk een [migratievoorstel](https://github.com/react/react/issues/32571), de [publicatie van Compiler v1](https://github.com/reactjs/react.dev/pull/8065) en [platformonderhoud in React Native](https://github.com/react/react-native/commit/8c9c402baf71f7a9aef9f7ebefcc4230054cc57e). Leg de bewijssoort vast voordat een regel een bronlabel krijgt.

- [pstack #573](https://github.com/cursor/plugins/pull/573), [#633](https://github.com/cursor/plugins/pull/633) en [#721](https://github.com/cursor/plugins/pull/721) gaan over bruikbare startdata, nuances bij harde regels en gegenereerde tests wanneer formeel bewijs ontbreekt.

# Padinventaris

Tien eigen repositories met ESLint, zeven met tsconfig, zes met workflows, drie met scripts, twee met CLAUDE.md en één per categorie voor Oxlint, Vitest, Playwright, .cursor en compiler/. Geen treffers voor AGENTS.md, Biome, Dependency Cruiser of Knip in de onderzochte patronen buiten node_modules. Zeventien projecten gebruiken Ember CLI. Tel populariteit daarom niet als stem voor een React-keuze.

## 59 eigen repositories

`-_-`, `advent-of-code-2018`, `benny-avatars`, `birthday-puzzle`, `bitburner-scripts`, `boba-js`, `brainmaxxing`, `component-best-practices`, `deadcrabs`, `e4e-2015`, `elixir-portal-test`, `elixir-workshop-pragdave`, `elixirconf-2016`, `elixirconf-2017`, `ember-api-feature-flags`, `ember-crumbly`, `ember-crumbly-demo`, `ember-deep-set`, `ember-gsg`, `ember-gsg-reference`, `ember-hypersearch`, `ember-in-viewport-demo`, `ember-ja-query`, `ember-lazy-video`, `ember-macaroni`, `ember-pipeline`, `ember-redux-experiment`, `ember-test-component`, `ember-toggle-helper`, `ember-workshop`, `emberconf-2015`, `emberconf-2016`, `emberconf-2017`, `flushed`, `go-test`, `hiring-without-whiteboards`, `homebrew-tap`, `how`, `hww-api`, `monkers`, `noodle`, `number1.pizza`, `orion_takehome`, `peedy`, `poteto`, `poteto.github.io`, `react-compiler-styled-jsx`, `react-test`, `remark-lint-hiring-without-whiteboards-links`, `repro-32440`, `reverse_proxy`, `rustconf-2020`, `rustic`, `steamcircle`, `styleguides`, `terraform`, `validated-proxy`, `verification-skill-example`, `vscode-tinacious-contrast`

## 27 forks

`Guildsite`, `emberfire`, `erlguten`, `highcharts-rails`, `jest`, `jquery-datatables-rails`, `jsonapi-deserializable`, `jsonapi-parser`, `munson`, `octopress-relatedposts`, `oxc`, `plugins`, `react`, `react-dropdown`, `react-fittext`, `react-googlemaps`, `react-native`, `react-typeahead`, `react-waypoint`, `reactjs.org`, `relay`, `select2-rails`, `stylex`, `syntax`, `vite`, `vite-plugin-react`, `webamp`
