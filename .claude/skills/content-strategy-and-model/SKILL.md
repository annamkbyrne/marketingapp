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
