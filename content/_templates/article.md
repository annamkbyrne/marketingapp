---
# TEMPLATE: article (evergreen reference). Copy to content/articles/<slug>.md and delete the comments.
# The build rejects unknown fields (strict), so keep only these.
type: article                   # fixed: article
title: Article title            # 3-90 chars
slug: article-slug              # lowercase words joined by hyphens; must match the file name
summary: One sentence benefit, 20 to 160 characters.
outcome: The result the reader gets, not the topic.   # 10-200 chars
topics: [topic-one, topic-two]  # 1 to 5
level: start                    # start | grow | scale
minutes: 7                      # whole number, 1 to 60
access: public                  # public | members (v1: public)
published: 2026-12-01           # YYYY-MM-DD
# updated: 2026-12-15           # optional
next_step: { label: Do the one next thing, href: /library/other-slug/ }   # exactly one
related: []                     # up to 6 slugs of existing items
reflection_prompt: One question the reader can answer for themselves.   # optional, max 200
takeaways:                      # 3 to 5, each up to 160 chars
  - First takeaway.
  - Second takeaway.
  - Third takeaway.
sources: []                     # optional list of full https:// URLs; only real sources, never invented
# hero_image: /images/example.jpg   # optional
# hero_alt: Describe the image      # REQUIRED if hero_image is set
---
Write the article here. Use plain headings that say what each section gives you.
Name the source in the text whenever you use a fact, and list its URL in `sources`.
End with the next step.
