"""Check the skill metadata and local Markdown file references from the repo root."""

from pathlib import Path
from urllib.parse import unquote, urlsplit

import yaml
from markdown_it import MarkdownIt


skill = Path("SKILL.md").read_text(encoding="utf-8").splitlines()
if not skill or skill[0] != "---" or "---" not in skill[1:]:
    raise SystemExit("SKILL.md: missing YAML frontmatter")
header = yaml.safe_load("\n".join(skill[1:skill.index("---", 1)]))
if not isinstance(header, dict) or header.get("name") != "ux-clarity":
    raise SystemExit("SKILL.md: expected name ux-clarity")
description = header.get("description")
if not isinstance(description, str) or not description.strip():
    raise SystemExit("SKILL.md: expected a nonempty description")

metadata = yaml.safe_load(Path("agents/openai.yaml").read_text(encoding="utf-8"))
if "$ux-clarity" not in metadata["interface"]["default_prompt"].split():
    raise SystemExit("agents/openai.yaml: invoke $ux-clarity in default_prompt")

markdown = MarkdownIt().enable("table")
broken = []
for document in Path(".").rglob("*.md"):
    for block in markdown.parse(document.read_text(encoding="utf-8")):
        for token in block.children or []:
            target = token.attrGet("href") or token.attrGet("src")
            if not target:
                continue
            url = urlsplit(target)
            if url.scheme or url.netloc or not url.path:
                continue
            if not (document.parent / unquote(url.path)).exists():
                broken.append(f"{document}: missing {target}")
if broken:
    raise SystemExit("\n".join(broken))
print("Skill metadata and local file links passed.")
