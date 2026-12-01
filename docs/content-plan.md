# Content plan and voice guide (launch library)

Owner: Margo (content-strategist). Written by Hazel (content-editor) from this plan. Fields follow `knowledge/frontend-engineer/examples/content-schema.mts` exactly.

Site tagline: **Resources and tools to help you create a profitable business**

## Rules for every item

- Library content is `access: public` in v1, so every item must pass Google's people-first questions (first-hand expertise, complete enough to act on, worth bookmarking).
- No invented testimonials, client results, statistics or case studies. Where the owner's real example is needed, write `<!-- TODO(owner): <what is needed> -->` in the body (an HTML comment, see House style). Never in front matter. Older drafts that use plain `TODO(owner):` text should move to the comment form.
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
The bigger offer your first one will sit next to:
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
- Use "you" and "I" (the owner). Avoid "we" unless it means the owner and the client working together.
- Numbers: only ones the owner or a cited source supplies. Say where they come from.
- Avoid: "unlock", "game-changer", "supercharge", "effortless", "guaranteed", "passive income". (Banned because they promise more than we can show.)
- Where the owner's real experience is needed, write the marker in the House style section below and keep the rest of the draft useful.
- Headlines, summaries and section headings follow the House style below. Where it differs from a rule above, the House style wins.

## House style (2026-12-01)

Goal: every piece reads like a confident, warm, practical expert talking to one solo business owner, and is easy to scan on a phone. This is the standard for every item, including drafts agents propose in the console. It was drawn from what makes a well-loved small-business blog work (promise a payoff, name the pain, give concrete how-to, close with one piece of advice). Write everything originally, in the owner's voice. Never reuse another site's sentences, titles, structure word for word, names or brand.

### Hard rules (these never bend)

1. **No invented facts.** No made-up statistics, studies, sources, testimonials, client results, named people, founders or quotes. No "47 owners told us".
2. **Evidence is real and linked.** Use a number only if the owner supplied it or it comes from a real source you can link (the sources in `docs/01-use-case-and-content-model.md` and `knowledge/content-strategist/docs/` are already checked). Name the source in the sentence, then add the full URL to `sources` on articles. No source, no number: make the point in words.
3. **Real voices are placeholders until supplied.** Write `<!-- TODO(owner): add a real client or peer tip here -->`. When a sentence states a personal fact ("I used to charge by the hour"), add `<!-- TODO(owner): confirm this is true for you -->` right after it.
4. **One outcome, one next step.** Every item keeps its `outcome` and ends with exactly one `next_step`.
5. **Plain Markdown only.** No raw HTML. The only allowed HTML is the TODO comments above. Keep paragraphs to 1 to 3 sentences.

### The parts, in order

| Part | Where | What good looks like |
|---|---|---|
| Headline | `title` (3-90 chars) | Promises a payoff the reader wants. Specific and a little bold. |
| Dek | `summary` (20-160 chars) | One line that names the shift. Does not repeat the title. |
| Opening | first 1 to 2 sentences of the body | Names the reader's pain or temptation. Then who is talking and why they can say it. Then a one-line promise of what follows. |
| Sections | `##` headings | Phrased as ideas, not labels. |
| Tips | bullets inside sections | **Bold lead-in.** 1 to 2 sentences: what to do, how, why it works. |
| Evidence | in the text | Real, named, linked. See rule 2. |
| Close | last section | "The one thing I'd leave you with", then the single next step. |

The page shows the title and summary from front matter, so the body does not repeat them. Start the body with the opening paragraph. Use `##` for sections and `###` only if you must.

### Headline formulas

Title Case, as in the launch library (the owner's reference blog uses it). Benefit first. Use `title_em` (optional, must be a phrase inside the title) to italicise the key word if the design uses it.

| Formula | Example shape |
|---|---|
| The key to [result]: [how] | "The key to a fair price: start with the result" |
| The [method] I use to [result] | "The pricing check I use before I quote anyone" |
| How to [do the thing] without [the pain] | "How to raise your prices without losing your best clients" |
| [Number] ways/tips to [result] | "5 ways to make your offer easier to say yes to" (only if the body really has that many) |
| [Pain or myth]: [what to do instead] | "Discounting isn't kindness: what to offer instead" |

Check: would a tired owner on a phone know the payoff in three seconds? Does the title keep the promise? No hype words, no fear.

### The dek (`summary`)

One line that names the shift from where the reader is to where they could be. Under 160 characters. Example: "Your price is a decision, not a guess. Here is how to make it in one sitting."

### The opening

1. Sentence 1 to 2: the pain or temptation, in the reader's words ("It is easy to quote a price that feels safe and then resent the work.").
2. Sentence 3: who is talking and why they know. First-person, owner's real experience. Add the confirm marker when it states a personal fact.
3. Last line: a plain promise ("Here is the short version.").

Don't open with a definition, a history of the topic or "In today's fast-paced world".

### Voice: first-person expertise, second-person advice

- Say "I" for what the owner has done or learned, and "you" for what the reader will do. "I've learned that...", "Here is what I do now."
- Warm and confident, with an occasional light aside. Never at the cost of clarity.
- Be concrete: what to do, how, why it works, and a small example. If you can't give an example without inventing one, use a TODO marker.
- Keep the existing Do/Don't table above in force.

### Section headings as ideas

A heading says the idea, so a skimmer gets the argument from headings alone.

| Label (avoid) | Idea (use) |
|---|---|
| Step 1 | Start with the result, not your time |
| Common mistakes | Why pricing by the hour keeps you stuck |
| Tips | Three habits that make the price easier to say |
| Conclusion | The one thing I'd leave you with |

Training lessons may keep "Do this now" or "Action steps" as the last labelled section because the app also lists the action steps.

### Bulleted tips with bold lead-ins

```
- **Write the reason first.** Put one sentence on why the price is fair before you pick the number. It stops you from drifting to a figure that feels safe.
- **Use their words.** Describe the result the way a client said it to you. They'll recognise themselves, and the price makes sense.
```

Each bullet: bold lead-in (2 to 6 words, ending with a full stop), then 1 to 2 sentences. No bullet without something the reader can do.

### Roundup format (use only with real voices)

A roundup pulls short tips from several real people. Until the owner supplies them, write the structure with placeholders and keep the frame useful on its own.

```
## What a good [thing] looks like in practice

<!-- TODO(owner): add a real client or peer tip here -->
**My tip:** [what I used to do] -> [what I do now] -> [what changed].

<!-- TODO(owner): add a real client or peer tip here -->
**Their tip:** [name and business, with permission]. [Their tip in their own words].
```

Each tip is a mini-story: what I used to do, what I do now, the result. Only the owner's own story, or a quote the person has agreed to, goes in. Never write a named contributor from imagination.

### The close: "the one thing I'd leave you with"

Last section. Heading like "The one thing I'd leave you with". One sentence of advice, one sentence on what it makes possible, then the `next_step` as the only link or call to action. Don't add a second link or a summary of everything above.

```
## The one thing I'd leave you with

Say the reason before the number. When you can explain the price in a sentence, you'll hold it with more confidence.

Next: fill in the pricing worksheet.
```

The final line mirrors the `next_step` label. The app also renders the next step as a button, so the closing line should agree with it.

### Before and after (a made-up sample, not for the library)

This is a teaching example about invoicing. It contains no statistics and no people.

**Before** (what we avoid):

> Title: Invoicing tips
> Summary: Some tips about invoicing for small businesses.
>
> Invoicing is an important part of running a business. There are many things to consider. First, you should send invoices on time. Second, consider using software. Finally, follow up on late payments. Following these tips can help improve your cash flow.

Why it fails: the title promises nothing, the opening names no pain, the tips have no how-to, there is no voice and the close lists no single step.

**After** (the house style):

> Title: Get paid faster: the invoice habit that ends the chasing
> Summary: Late payments drain a one-person business. One small habit changes when the money arrives.
>
> It is awkward to chase a client for money you have already earned. <!-- TODO(owner): confirm this is true for you --> I used to wait until the end of the month, then send everything at once. Now I invoice the day the work is done. Here is how to set that up.
>
> ## Send it while they're still pleased
>
> - **Invoice on delivery day.** Send it with your final message, while the result is fresh. A client who has just seen the win pays more readily than one who has moved on.
> - **Put the due date in the subject line.** "Invoice 14: due Friday 12th" saves them opening the file to find out.
> - **Make paying one step.** Add the payment link on the first line, not at the bottom.
>
> ## A late reminder is service, not nagging
>
> Most late payments are forgotten, not refused. Send a short, friendly note the day after the due date: what's owed, the link, thanks.
>
> ## The one thing I'd leave you with
>
> Invoice the day you deliver. It takes two minutes and turns payment into the last step of the job, not a separate task you dread.
>
> Next: write your payment reminder (copy the template).

What changed: a payoff headline, a dek that names the shift, a pain-first opening with the confirm marker, idea headings, bold lead-in tips with how-to and why, no invented number, one close and one next step.

### Writer's checklist (run before you propose a piece)

- [ ] Headline promises a payoff and the body delivers it.
- [ ] Dek is one line and does not repeat the title.
- [ ] First 1 to 2 sentences name the reader's pain.
- [ ] Headings are ideas. Tips have bold lead-ins.
- [ ] Every number has a named, linked source, or it is gone.
- [ ] No invented people, quotes, clients or results. Personal facts carry a confirm marker.
- [ ] Closes with "the one thing I'd leave you with" and exactly one next step.
- [ ] Front matter passes `src/lib/content-schema.ts`.

## Hand-off to Hazel

Write the 7 files from the plan, using `content/_templates/` for the front matter and body skeleton, and the House style above for the writing. Run the schema check before you propose them. Keep `<!-- TODO(owner): ... -->` markers in the body so the owner can fill them in.
