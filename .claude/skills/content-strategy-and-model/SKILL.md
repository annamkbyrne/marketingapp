---
name: content-strategy-and-model
description: "Apply The Solo Journal content model and editorial standards to every blog post, article, training and resource. Use when planning, writing, editing or reviewing content."
user-invocable: false
metadata:
  roster-id: S41
  used-by: "content-strategist, content-editor"
---
# Content strategy and the content model

Fields (`docs/01`): `title`, `slug`, `type` (blog/article/training/resource), `summary` (≤160), `outcome`, `topics`, `level` (start/grow/scale), `minutes`, `access` (public/members), `published`, `updated`, `next_step` {label, href}, `related`, `reflection_prompt`, `takeaways` (3-5), `hero_image` + `hero_alt`.
- Training: `series`, `lesson`, `action_steps`, `review_after_days` (e.g. [2, 7, 30]).
- Resource: `file`, `file_type`, `file_size_kb`, `offline`, `used_in`.

Standards:
- `outcome` states the result, not the topic. Every item has exactly one `next_step`.
- Trainings: short lessons (5-10 min) with action steps and planned review, because spaced practice beats one-time reading.
- Public items are previews that lead to sign-up; members items are the library.
- File path: `content/<type-plural>/<slug>.md`.

## House style (2026-12-01)

Full guide: the "House style" section of `docs/content-plan.md`. Body skeletons are in `content/_templates/`. Summary:
- Headline promises a payoff ("The key to...", "The X I use to...", "How to ... without ..."). `summary` is a one-line dek that names the shift and doesn't repeat the title.
- Open by naming the reader's pain in 1 to 2 sentences, then who is talking and why they know. First person for expertise, "you" for advice.
- `##` headings phrased as ideas. Tips are bullets with a **bold lead-in** plus 1 to 2 sentences of how and why. Short paragraphs, no raw HTML.
- Evidence: real, named, linked sources only (`sources` on articles). No source, no number. Never invent statistics, people, quotes, clients or results.
- Real voices and personal facts are placeholders: `<!-- TODO(owner): add a real client or peer tip here -->` and `<!-- TODO(owner): confirm this is true for you -->`.
- Close with "The one thing I'd leave you with", then exactly one next step matching `next_step`.
- Never copy another site's wording, titles, names or structure verbatim.
