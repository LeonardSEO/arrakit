# Sources, adaptation, and evidence limits

This skill synthesizes Humanizer's concrete style checks with Sepia's structural editing, domain routing, and calibration. It is an adaptation, not an official release of either project.

## Pinned source snapshots

- [blader/humanizer](https://github.com/blader/humanizer/tree/0ef9fe5), snapshot `0ef9fe5`, skill metadata version 3.1.0. Adapted the 26-pattern taxonomy, voice matching, meaning-preservation checks, and prose-only file editing. Humanizer attributes its pattern base to [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing).
- [Nanako0129/sepia](https://github.com/Nanako0129/sepia/tree/0eb11d6), snapshot `0eb11d6`, release v0.13.0. Adapted structural-before-sentence diagnosis, four operations, professional-domain guidance, narrative checks, and restraint against overcorrection. The domain and narrative references here are condensed adaptations, not verbatim copies of Sepia's complete research ledger or rubric.
- Jenna Russell, Rishanth Rajendhran, Chau Minh Pham, Mohit Iyyer, and John Wieting, [StoryScope: Investigating idiosyncrasies in AI fiction](https://arxiv.org/abs/2604.03136v6), arXiv:2604.03136v6, revised 10 August 2026. [Code and data](https://github.com/jenna-russell/storyscope).

## What StoryScope establishes

The paper studies discourse-level narrative features in fiction. Its corpus contains 10,272 prompts, each paired with a human story and stories from five language models: 61,608 stories of approximately 5,000 words. It extracts 304 features across ten dimensions. Narrative-only features achieve 93.2% macro-F1 for human-versus-AI classification and 68.4% for six-way attribution in the reported experimental setup.

Reported differences include more overt theme explanation and streamlined plots in model stories, versus greater temporal complexity and morally ambiguous protagonist choices in human stories. These are aggregate tendencies with overlap, not rules that classify an individual sentence or story.

## What this skill does not claim

Detection performance does not establish that reversing a feature improves literary quality or that an editing recipe removes detectable signals. StoryScope did not validate this skill, its manual checklist, or the intervention order “architecture, then style.” Its fiction results do not establish effectiveness for Dutch stakeholder messages, technical documentation, or other professional genres.

The professional guidance is an editorial adaptation for relevance, precision, and venue fit. This package makes no numerical efficacy claim for it. Sepia cites additional studies; they are not all reproduced or independently audited here. Do not carry their performance numbers into claims about this combined skill.

## Deliberate synthesis decisions

- Preserve all 26 style-check categories without universal punctuation bans or treating watched words as proof.
- Use structural analysis where it helps the genre, without required flashbacks, subplot ratios, personality profiles, model identification, or artificial mistakes.
- Keep review separate from editing, while making ordinary rewrites return the useful final text rather than compulsory drafts and reports.
- Keep one entrypoint with local references. No plugin manifests, command-wrapper skills, executable dependencies, remote calls, or detector service are needed.

The upstream MIT notices are retained in [LICENSE](../LICENSE). Read this file for provenance or evidence questions; ordinary editing does not require browsing these sources.
