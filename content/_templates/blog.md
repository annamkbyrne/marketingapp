---
# TEMPLATE: blog post. Copy to content/blog/<slug>.md and delete the comments.
# The build rejects unknown fields (strict), so keep only these.
type: blog                      # fixed: blog
title: Post title               # 3-90 chars, says what the reader gets
slug: post-slug                 # lowercase words joined by hyphens; must match the file name
summary: One sentence benefit, 20 to 160 characters.
outcome: The result the reader gets, not the topic.   # 10-200 chars
topics: [topic-one]             # 1 to 5
level: start                    # start | grow | scale
minutes: 4                      # whole number, 1 to 60
access: public                  # public | members (v1: public)
published: 2026-12-01           # YYYY-MM-DD
# updated: 2026-12-15           # optional; set when you change the content
author: Owner name              # required for blog
next_step: { label: Do the one next thing, href: /library/other-slug/ }   # exactly one; label 3-60 chars; href starts with / or https://
related: []                     # up to 6 slugs of existing items
reflection_prompt: One question the reader can answer for themselves.   # optional, max 200
takeaways:                      # 3 to 5, each up to 160 chars
  - First takeaway.
  - Second takeaway.
  - Third takeaway.
# hero_image: /images/example.jpg   # optional
# hero_alt: Describe the image      # REQUIRED if hero_image is set
---
<!-- House style: docs/content-plan.md. Delete these comments (keep TODO(owner) ones until filled). -->
<!-- Title = a payoff headline. Summary = a one-line dek that names the shift. Don't repeat either here. -->

Opening: name the reader's pain or temptation in the first 1 to 2 sentences. Then say who is talking and why they know, in your own voice. <!-- TODO(owner): confirm this is true for you --> Then one line promising what follows.

## An idea-style heading that makes the point

Short paragraphs of 1 to 3 sentences. First person for your story, second person for the reader's move.

- **Bold lead-in.** What to do, how, and why it works, in 1 to 2 sentences.
- **Bold lead-in.** <!-- TODO(owner): add your real story or a real client or peer tip here -->

## A second idea-style heading

Only use a number if it has a named, linked source. Otherwise make the point in words.

## The one thing I'd leave you with

One sentence of advice, then one sentence on the payoff.

Next: [the same action as the next_step label].
