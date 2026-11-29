# Content plan and voice guide (launch library)

Owner: Margo (content-strategist). Written by Hazel (content-editor) from this plan. Fields follow `knowledge/frontend-engineer/examples/content-schema.mts` exactly.

Site tagline: **Resources and tools to help you create a profitable business**

## Rules for every item

- Library content is `access: public` in v1, so every item must pass Google's people-first questions (first-hand expertise, complete enough to act on, worth bookmarking).
- No invented testimonials, client results, statistics or case studies. Where the owner's real example is needed, write `TODO(owner): <what is needed>` in the body. Never in front matter.
- Exactly one `next_step` per item. `href` starts with `/` or `https://`. Internal links look like `/library/<slug>/`.
- `summary` 20 to 160 characters. `outcome` 10 to 200 and states a result. `takeaways` 3 to 5, each up to 160. `topics` 1 to 5. `related` up to 6 existing slugs. `minutes` is a whole number.
- Dates: `published: 2026-12-01` for all launch items (Hazel may adjust to the real publish date).
- Booking or sign-up destinations are the owner's decision. Until then every `next_step` points to another library item.
- No `hero_image` at launch. If one is added later, `hero_alt` is required.
- Schema is `.strict()`: do not add fields that are not in the schema (for example no `reading_time` or `sections` in front matter yet. Docs/01 lists them, the tested schema does not. See Needs).

## Launch set (7 files)

Story: a new client reads one article, does the lesson, downloads the worksheet and is pointed to the next thing. This exercises every content type and every lever.

| # | slug | type | file path |
|---|---|---|---|
| 1 | `price-your-first-offer` | article | `content/articles/price-your-first-offer.md` |
| 2 | `sell-the-result-not-the-hours` | article | `content/articles/sell-the-result-not-the-hours.md` |
| 3 | `one-next-step-per-page` | blog | `content/blog/one-next-step-per-page.md` |
| 4 | `find-the-result-clients-pay-for` | training (series `first-offer`, lesson 1) | `content/trainings/find-the-result-clients-pay-for.md` |
| 5 | `draft-your-first-offer` | training (series `first-offer`, lesson 2) | `content/trainings/draft-your-first-offer.md` |
| 6 | `pricing-worksheet` | resource | `content/resources/pricing-worksheet.md` |
| 7 | `first-offer-worksheet` | resource | `content/resources/first-offer-worksheet.md` |

That is 7 files (2 articles, 1 blog, 2 lessons, 2 resources). The training counts as one series.

### 1. price-your-first-offer (article)

- title: Price your first offer
- summary: A 3-step way to set a price you can defend, starting from the client's result.
- outcome: You leave with a price and a one-line reason you can say out loud.
- level: start | minutes: 7 | access: public
- topics: [pricing, offers]
- next_step: label "Fill in the pricing worksheet", href `/library/pricing-worksheet/`
- related: [sell-the-result-not-the-hours, pricing-worksheet]
- reflection_prompt: What price would you quote if you were sure it was fair?
- sources: leave `[]` unless Hazel cites a real source. Do not invent any.
- Body outline: (1) name the result in the client's words; (2) say what it is worth to them, in their terms, no invented numbers; (3) set a price, write the reason in one sentence; common mistake: pricing by hours. Ends with the worksheet.
- Why in the launch set: **Acquisition** (public, searchable topic that new owners-clients look for) and **Results** (ends in a concrete thing to make).

### 2. sell-the-result-not-the-hours (article)

- title: Sell the result, not the hours
- summary: Why describing the outcome beats listing hours, and how to rewrite an offer in one sentence.
- outcome: You rewrite one offer as a single sentence that names the result and who it is for.
- level: start | minutes: 6 | access: public
- topics: [offers, positioning]
- next_step: label "Start lesson 1: find the result", href `/library/find-the-result-clients-pay-for/`
- related: [price-your-first-offer, find-the-result-clients-pay-for]
- reflection_prompt: Which of your offers is still described by hours or sessions?
- Body outline: the "hours" sentence vs the "result" sentence, a fill-in sentence frame ("I help [who] get [result] by [how], so they can [what changes]"), real examples flagged `TODO(owner)`, none invented.
- Why: **Leverage** (a result-based offer can be delivered through the library) and **Retention** (leads into the training).

### 3. one-next-step-per-page (blog)

- title: One next step per page
- summary: Why every piece in this library ends with one thing to do, and how to use that in your own work.
- outcome: You choose one next step for the last thing you send a client.
- level: start | minutes: 4 | access: public
- author: The Solo Journal (owner replaces with their name)
- topics: [clients, content]
- next_step: label "Read: Price your first offer", href `/library/price-your-first-offer/`
- related: [price-your-first-offer]
- reflection_prompt: What is the one thing you want a client to do after your next email?
- Body outline: personal, short. Explain the rule (one next step) and why choices stall action. First-hand story as `TODO(owner)`. Do not claim research results; the only citable evidence is in docs/01.
- Why: **Retention** and **Upsell** (shows the pattern the owner will reuse); a blog gives clients a reason to return. Replace with a real first post from the owner when they have one.

### 4. find-the-result-clients-pay-for (training, lesson 1)

- type: training, series `first-offer`, lesson 1
- title: Find the result clients pay for
- summary: Lesson 1 of 2. Write down the one result a client would pay you to reach.
- outcome: You have one sentence naming who you help and the result they want.
- level: start | minutes: 8 | access: public
- topics: [offers, positioning]
- action_steps (3): "List the last three things a client thanked you for." / "Circle the one that changed something in their business." / "Write it as: I help [who] get [result]."
- review_after_days: [2, 7, 30]
- next_step: label "Next: draft your first offer", href `/library/draft-your-first-offer/`
- related: [sell-the-result-not-the-hours, first-offer-worksheet, draft-your-first-offer]
- reflection_prompt: What result do clients bring up without being asked?
- Why: **Results** (short lesson, action steps, planned review) and **Retention** (series keeps clients returning).

### 5. draft-your-first-offer (training, lesson 2)

- type: training, series `first-offer`, lesson 2
- title: Draft your first offer
- summary: Lesson 2 of 2. Turn your result sentence into a one-page offer with a price and a reason.
- outcome: You have a one-page offer: result, what is included, price and the reason for it.
- level: start | minutes: 10 | access: public
- topics: [offers, pricing]
- action_steps (4): "Copy your result sentence from lesson 1 to the top of the worksheet." / "List what is included. Keep it to three things." / "Set a price and write the reason in one sentence." / "Show it to one person and note what they ask."
- review_after_days: [2, 7, 30]
- next_step: label "Fill in the pricing worksheet", href `/library/pricing-worksheet/`
- related: [find-the-result-clients-pay-for, price-your-first-offer, first-offer-worksheet]
- reflection_prompt: What would make this offer an easy yes for the right client?
- Why: **Results** and **Upsell** (last lesson points to the next tool; once the owner has a booking page, swap in "Book a review").

### 6. pricing-worksheet (resource)

- title: Pricing worksheet
- summary: A one-page worksheet that walks you from the client's result to a price and a one-line reason.
- outcome: A filled-in worksheet with your price, your anchor offer and your reason.
- level: start | minutes: 15 | access: public
- topics: [pricing]
- file: `/files/pricing-worksheet.pdf` | file_type: pdf | file_size_kb: see "Resource files" | offline: true
- used_in: [price-your-first-offer, draft-your-first-offer]
- next_step: label "Read: Price your first offer", href `/library/price-your-first-offer/`
- related: [price-your-first-offer]
- takeaways: "Start from the result, not the hours." / "One anchor offer is enough." / "The reason comes before the number."
- Body: two lines: how to use it (print it or fill it in on a phone) and what to do with the finished page.
- Why: **Leverage** (a downloadable that serves every client) and **Results**.

### 7. first-offer-worksheet (resource)

- title: First offer worksheet
- summary: A one-page worksheet for writing your first offer: who it is for, the result, what is included.
- outcome: A one-page offer you can show to a client this week.
- level: start | minutes: 20 | access: public
- topics: [offers, positioning]
- file: `/files/first-offer-worksheet.pdf` | file_type: pdf | offline: true
- used_in: [find-the-result-clients-pay-for, draft-your-first-offer]
- next_step: label "Start lesson 1: find the result", href `/library/find-the-result-clients-pay-for/`
- related: [find-the-result-clients-pay-for, draft-your-first-offer]
- takeaways: "Name one person you help." / "State the result in one sentence." / "Three things included is enough."
- Why: **Leverage** and **Results** (the thing clients make in the training).

## Resource files

`file_type: pdf` for both. Each is a simple one-page A4/Letter PDF, plain text with ruled blank lines for writing, large type, black on white, document title set, no images. Remy generates them at build time or commits them as static files at `/files/<slug>.pdf`, then sets `file_size_kb` from the real file size (an integer, rounded up). Hazel puts the real number in front matter after the files exist. The text below is final.

### /files/pricing-worksheet.pdf

```
PRICING WORKSHEET
The Solo Journal: Resources and tools to help you create a profitable business

Name: ____________________   Date: ____________

1. THE RESULT
Who do you help, and what result do they get?
____________________________________________
____________________________________________

2. WHAT IT CHANGES FOR THEM
In their words, what is different once they have this result?
____________________________________________
____________________________________________

3. YOUR ANCHOR OFFER
The one offer you will price first:
____________________________________________

4. THE REASON (write this before the number)
I charge this because ______________________
____________________________________________

5. THE PRICE
My price: ____________   What is included: ____________________

6. SAY IT OUT LOUD
Read your reason and price to one person. What did they ask?
____________________________________________
____________________________________________

NEXT STEP: Book 10 minutes this week to show your price to one client.
```

### /files/first-offer-worksheet.pdf

```
FIRST OFFER WORKSHEET
The Solo Journal: Resources and tools to help you create a profitable business

Name: ____________________   Date: ____________

1. WHO IT IS FOR
One kind of person you help:
____________________________________________

2. THE RESULT
I help ____________ get ____________ so they can ____________.

3. WHAT IS INCLUDED (three things at most)
a) _________________________________________
b) _________________________________________
c) _________________________________________

4. PRICE AND REASON
Price: ____________
I charge this because ______________________

5. WHO WILL I SHOW THIS TO, AND WHEN?
Name: ____________________   Day: ____________

NEXT STEP: Show this page to that person.
```

## Metrics for the launch set

Each metric is a question the owner can answer from the app or by asking. No numbers are promised.

| Lever | Item(s) | How we will know |
|---|---|---|
| Acquisition | articles 1, 2 (public) | Public page views, then sign-ups (needs privacy-friendly analytics, owner decision) |
| Results | lessons 4, 5, resources | Lesson 2 completion; worksheets downloaded; clients who say they set a price |
| Retention | blog 3, series | Clients who return to start lesson 2 within 7 days |
| Upsell | `next_step` on lesson 2 | Clicks on the final `next_step`; replace with a booking link when the owner has one |
| Leverage | resources | Downloads per member; fewer live sessions spent explaining pricing |

Until analytics exist, the owner can ask the first 5 clients "what did you do after reading?" and note the answers.

## Voice guide

The owner's voice: warm, direct, practical. Short sentences. Second person ("you"). Plain words. One idea per paragraph. Every piece ends with one next step. Read on a phone: paragraphs of 1 to 3 sentences, headings that say what the section gives you.

| Do | Don't |
|---|---|
| "Write the reason first. Then pick the number." | "It is imperative to leverage a value-based pricing paradigm." |
| "Do this today: list the last three things a client thanked you for." | "Consider reflecting on potential areas of client appreciation." |
| "You do not need a perfect price. You need one you can explain." | "Pricing is the single most important decision you will ever make." |
| "Here is how I did it. TODO(owner): add your real example." | "Sarah, a coach, tripled her income in 30 days." (invented) |
| "Clients who see their progress tend to stay. That is why each lesson ends with something you made." | "This will 10x your business." |
| "Takes about 8 minutes." | "Quick read!" (when it takes 20) |
| One link at the end: "Next: draft your first offer." | Five links in the last paragraph. |
| "If this does not fit your business, skip it." | Fear or pressure: "Don't get left behind." |
| Name the source in the text when you use a fact. | "Studies show..." with no source. |

Style rules:
- Titles say what the reader gets. Sentence case.
- Headings are plain: "Step 1: Name the result".
- Use "you" and "I" (the owner). Avoid "we" unless it means the owner and the client working together.
- Numbers: only ones the owner or a cited source supplies. Say where they come from.
- Summaries state the benefit in one sentence and never repeat the title.
- Avoid: "unlock", "game-changer", "supercharge", "effortless", "guaranteed", "passive income".
- Where the owner's real experience is needed, write `TODO(owner): <specific thing>` and keep the rest of the draft useful.

## Hand-off to Hazel

Write the 7 files from the plan, using `content/_templates/` for the front matter. Run the schema check before you propose them. Keep `TODO(owner)` markers in the body so the owner can fill them in.
