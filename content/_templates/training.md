---
# TEMPLATE: training lesson. Copy to content/trainings/<slug>.md and delete the comments.
# One file per lesson. Lessons of the same series share `series`.
# The build rejects unknown fields (strict), so keep only these.
type: training                  # fixed: training
title: Lesson title             # 3-90 chars
slug: lesson-slug               # lowercase words joined by hyphens; must match the file name
summary: Lesson 1 of N. One sentence benefit, 20 to 160 characters.
outcome: What the learner has made or decided by the end.   # 10-200 chars
topics: [topic-one]             # 1 to 5
level: start                    # start | grow | scale
minutes: 8                      # keep lessons 5 to 10 minutes (schema allows 1 to 60)
access: public                  # public | members (v1: public)
published: 2026-12-01           # YYYY-MM-DD
# updated: 2026-12-15           # optional
series: series-slug             # slug shared by every lesson in the series
lesson: 1                       # whole number, 1 or more; order within the series
action_steps:                   # 1 to 7 concrete things to do
  - First action step.
  - Second action step.
review_after_days: [2, 7, 30]   # days after finishing to revisit; default is [2, 7, 30]
next_step: { label: Next lesson, href: /library/next-lesson-slug/ }   # exactly one; last lesson points to the next offer or tool
related: []                     # up to 6 slugs (other lessons, the worksheet)
reflection_prompt: One question the learner can answer for themselves.   # optional, max 200
takeaways:                      # 3 to 5, each up to 160 chars
  - First takeaway.
  - Second takeaway.
  - Third takeaway.
# hero_image: /images/example.jpg   # optional
# hero_alt: Describe the image      # REQUIRED if hero_image is set
---
<!-- House style: docs/content-plan.md. Delete these comments (keep TODO(owner) ones until filled). -->
<!-- Keep it to 5 to 10 minutes: one idea, one worked example, then the action steps. -->

Opening: name the pain this lesson solves in 1 to 2 sentences. Then say who is teaching and why they know. <!-- TODO(owner): confirm this is true for you --> Then say what the learner will have made by the end.

## The idea, phrased as a claim

Short paragraphs. One idea only.

- **Bold lead-in.** What to do, how, and why it works, in 1 to 2 sentences.
- **Bold lead-in.** The next part of the how-to.

## A worked example you can copy

<!-- TODO(owner): add a real example from your own practice here -->
Show before, then after. Don't invent a client or a result.

## Do this now

Repeat the `action_steps` as a short numbered list the learner can tick off. Say when you will revisit it (see `review_after_days`).

## The one thing I'd leave you with

One sentence of advice, then one sentence on the payoff.

Next: [the same action as the next_step label].
