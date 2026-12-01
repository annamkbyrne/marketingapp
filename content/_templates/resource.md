---
# TEMPLATE: resource (downloadable file). Copy to content/resources/<slug>.md and delete the comments.
# The build rejects unknown fields (strict), so keep only these.
type: resource                  # fixed: resource
title: Resource title           # 3-90 chars
slug: resource-slug             # lowercase words joined by hyphens; must match the file name
summary: One sentence benefit, 20 to 160 characters.
outcome: What the client has made once it is filled in.   # 10-200 chars
topics: [topic-one]             # 1 to 5
level: start                    # start | grow | scale
minutes: 15                     # time to complete it, whole number, 1 to 60
access: public                  # public | members (v1: public)
published: 2026-12-01           # YYYY-MM-DD
# updated: 2026-12-15           # optional
file: /files/resource-slug.pdf  # must be /files/<lowercase-hyphen-name>.pdf|docx|xlsx
file_type: pdf                  # pdf | docx | xlsx; must match the file extension
file_size_kb: 120               # whole number above 0; use the real size of the file
offline: true                   # true lets the client save it for offline use
used_in: []                     # slugs of the lessons or articles that use this file
next_step: { label: Read the related article, href: /library/other-slug/ }   # exactly one
related: []                     # up to 6 slugs
reflection_prompt: One question the client can answer after using it.   # optional, max 200
takeaways:                      # 3 to 5, each up to 160 chars
  - First takeaway.
  - Second takeaway.
  - Third takeaway.
# hero_image: /images/example.jpg   # optional
# hero_alt: Describe the image      # REQUIRED if hero_image is set
---
<!-- House style: docs/content-plan.md. Delete these comments (keep TODO(owner) ones until filled). Keep it short; the file does the work. -->

Opening: one or two sentences naming the problem this page solves, in the client's words.

## How to use it

- **Print it or fill it in on your phone.** Say what to have ready (for example, your last three client notes).
- **Work top to bottom.** Say which section matters most and why.

## What to do with the finished page

One sentence on who to show it to or where to use it.

## The one thing I'd leave you with

One sentence of advice, then one sentence on the payoff.

Next: [the same action as the next_step label].
