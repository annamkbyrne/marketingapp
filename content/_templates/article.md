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
<!-- House style: docs/content-plan.md. Delete these comments (keep TODO(owner) ones until filled). -->
<!-- Title = a payoff headline. Summary = a one-line dek that names the shift. Don't repeat either here. -->

Opening: name the reader's pain or temptation in the first 1 to 2 sentences. Then say who is talking and why you know (first person). <!-- TODO(owner): confirm this is true for you --> Then one line promising what follows.

## An idea-style heading that makes the point

One or two short paragraphs, then tips:

- **Bold lead-in.** What to do, how, and why it works, in 1 to 2 sentences.
- **Bold lead-in.** A small, real example. If you can't give one without inventing it, add <!-- TODO(owner): add a real example here -->.
- **Bold lead-in.** Name any fact's source in the sentence and list its full URL in `sources`. No source, no number.

## A second idea-style heading

Short paragraphs. Speak to "you". Say "I" only for what the owner has really done.

## The one thing I'd leave you with

One sentence of advice, then one sentence on what it makes possible.

Next: [the same action as the next_step label].
