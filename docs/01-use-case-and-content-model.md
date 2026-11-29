# 1. Use case and content model

## The use case

A solo business owner (coach, consultant, freelancer, creator) sells expertise. Their clients pay for access to that expertise between sessions. Today it is scattered across emails, Google Drive links, a blog and recorded calls. **The Solo Journal puts it in one app on the client's phone**: blogs, articles, trainings (lessons in a series) and downloadable resources (worksheets, templates, checklists), with offline reading and a "what to do next" on every page.

### Who uses it

| Person | Goal | What the app gives them |
|---|---|---|
| **Client** (member) | Get results from what they bought; find the right resource fast | Installed app icon, search, trainings in order, downloads that work offline, a reflection prompt on each piece |
| **Owner** (solo business) | Deliver more value without more hours; keep clients longer; sell the next offer | One place to publish, a content model that nudges clients forward, the Agent Console to draft and update content with AI help |
| **Agents** (`.claude/agents/`) | Help the owner write, edit, and improve the app | Read access to the repo, the ability to *propose* changes the owner approves |

### Core jobs

1. **Read**: open the app, continue where you left off, read a blog post or article.
2. **Learn**: work through a training series lesson by lesson, with short lessons and action steps.
3. **Download**: get a worksheet or template, keep it available offline.
4. **Find**: search everything by keyword, filter by topic or type.
5. **Act**: every item ends with one clear next step (do this exercise, read this next, book a session).

## The content "API": fields and why each one matters

The content is the app's data. We do not need a paid or hosted API: each item is a Markdown file with front-matter fields in this repository, and the build turns them into static pages plus a static JSON index (`/content/index.json`) that the app and search read. That index is our API. It is free, open, versioned in Git, and works offline once cached.

### Shared fields (every content type)

| Field | Type | Example | How it helps grow the business |
|---|---|---|---|
| `title` | string | "Price your first offer" | Clear titles are what clients search for. |
| `slug` | string | `price-your-first-offer` | Stable URLs let the owner link to items from emails and sessions. |
| `type` | enum: `blog`, `article`, `training`, `resource` | `article` | Lets the app show the right layout and filters. |
| `summary` | string, max 160 chars | "A 3-step way to set a price you can defend." | Shown in lists and search results; decides whether a client opens it. |
| `outcome` | string | "You leave with a price and a one-line justification." | States the result, not the topic. Clients who see progress stay (see retention below). |
| `topics` | list of strings | `[pricing, offers]` | Filters and "related" lists. Shows the owner which topics clients use. |
| `level` | enum: `start`, `grow`, `scale` | `start` | Lets each client find content for their stage, and maps to the owner's offers. |
| `minutes` | number | `7` | Short, honest time estimates fit phone use and microlearning (see evidence). |
| `access` | enum: `public`, `members` | `members` | `public` items are a free preview that brings in new clients; `members` items are the paid library. |
| `published` / `updated` | date | `2026-11-01` | "Updated" shows the library is maintained, which supports renewals. |
| `next_step` | object: `label`, `href` | "Book a pricing review", `/book` | Turns reading into action and into the next sale. The single strongest lever in this list. |
| `related` | list of slugs | `[offer-ladder]` | Keeps clients moving through the library instead of leaving after one item. |
| `reflection_prompt` | string | "What price would you charge if you were sure?" | A journaling question ties into the app's name and turns reading into practice. |
| `takeaways` | list of strings (3 to 5) | | Scannable on a phone; doubles as a recap for spaced review. |
| `hero_image`, `hero_alt` | image path, string | | `hero_alt` is required for accessibility (doc 5). |

### Type-specific fields

| Type | Extra fields | Why |
|---|---|---|
| `blog` | `author`, `reading_time` | Personal voice; regular posts give clients a reason to open the app. |
| `article` | `sections` (table of contents), `sources` | Evergreen reference content; sources build trust. |
| `training` | `series` (slug), `lesson` (number), `action_steps` (list), `review_after_days` (list, e.g. `[2, 7, 30]`) | Ordered short lessons with practice, and planned review points (spaced repetition, see evidence). |
| `resource` | `file` (path), `file_type` (pdf, docx, xlsx), `file_size_kb`, `offline` (bool), `used_in` (list of slugs) | Downloads are the most tangible member benefit. `offline: true` means the service worker caches it when the client saves it. `used_in` links a worksheet back to the training that uses it. |

## How the content model helps "10x" a solo business

A solo business cannot grow by adding hours. It grows by (a) keeping clients longer, (b) helping them get results so they buy again and refer others, and (c) delivering the same expertise to more people without more live time. The fields above map onto those levers. "10x" is a goal, not a promise: the evidence below supports each lever, and the metrics show whether it is working.

| Lever | Fields that drive it | Evidence | What to measure |
|---|---|---|---|
| **Retention**: clients stay longer | `outcome`, `next_step`, `related`, `updated` | Bain & Company research by Frederick Reichheld found that raising customer retention by 5% raises profits by 25% to 95% ([HBR, 2014](https://hbr.org/2014/10/the-value-of-keeping-the-right-customers)). | Renewal rate, monthly active members |
| **Results**: clients actually learn and apply | `minutes`, `takeaways`, `action_steps`, `review_after_days`, `reflection_prompt` | Spaced digital education beat massed (all-at-once) online education for knowledge and for behavior change in a meta-analysis of 23 studies ([Martinengo et al., 2024, JMIR](https://consensus.app/papers/details/w:1ac5c0bf-aae8-4ab4-a9af-017816820776/?utm_source=claude_desktop)). In a randomized study of 26,258 physicians, spaced repetition beat no repetition for learning (58% vs 43%) and for transfer ([Price et al., 2024, Academic Medicine](https://consensus.app/papers/details/w:26702a87-909e-44cc-88a9-dbdf1aea6bec/?utm_source=claude_desktop)). Reviews of microlearning find positive effects on knowledge, engagement and motivation ([Monib et al., 2024, Heliyon](https://consensus.app/papers/details/w:2690e25e-76aa-4af7-b95c-feb287c4de33/?utm_source=claude_desktop)), but a 2026 review warns that brevity alone is not the mechanism: practice and feedback matter, and long-term retention is rarely measured ([Musheer et al., 2026](https://consensus.app/papers/details/w:87f308b2-18bd-42e4-94f6-28afdbc7fa6b/?utm_source=claude_desktop)). So: short lessons *with* action steps and planned review. | Lesson completion, action steps marked done, client results reported |
| **Leverage**: one piece of content serves every client | `access`, `level`, `topics`, `resource.file` | Content delivered once and reused is the basic economics of a content library; no single source quantifies it for solo businesses, so measure it directly. | Live hours per client per month (should fall), resources downloaded per member |
| **Acquisition**: free previews bring in new clients | `access: public`, `summary`, `next_step` | Email returns about $36 per $1 spent on average, higher than other channels ([Litmus](https://www.litmus.com/resources/email-marketing-roi)); 71% of B2B marketers use an email newsletter as part of content marketing ([Content Marketing Institute 2025 research, via OptinMonster](https://optinmonster.com/email-marketing-statistics/)). Public items with a sign-up `next_step` feed that list. | Public page views to sign-ups, sign-ups to paying clients |
| **Upsell**: each item points to the next offer | `next_step`, `level` | Retention evidence above; existing clients already trust the owner. | Clicks on `next_step`, bookings from the app |

### What the app does with these fields

- **Home**: "Continue" (last unfinished training lesson, stored on the device), "New this week" (by `published`), "For your stage" (by `level`).
- **Item page**: `outcome` at the top, body, `takeaways`, `action_steps`, `reflection_prompt` (answer saved on the device only), then `next_step` and `related`.
- **Library**: filter by `type`, `topics`, `level`, `minutes`; search with Pagefind.
- **Downloads**: list of `resource` items with size; "Save for offline" button for items with `offline: true`.
- **Review nudges** (later, optional): use `review_after_days` with web push on platforms that support it (doc 2).

### Privacy

Reading progress and reflection answers stay on the client's device (IndexedDB) in the first version. Nothing about individual clients is sent to the Claude API. If the owner later wants analytics, choose a privacy-friendly tool and say so in a privacy note.

## Content authoring options

1. **Start**: the owner (or an agent via the Agent Console) writes Markdown files in `content/`. Approving an agent's proposal commits the file and redeploys. This needs no extra service.
2. **Later, optional**: [Decap CMS](https://decapcms.org/docs/intro/) (formerly Netlify CMS, open source) gives a web form editor that commits to Git. Its field types ("widgets") map to the fields above, including a `relation` widget for `related` and `used_in` ([Decap widgets](https://decapcms.org/docs/widgets/)). Its GitHub backend needs an OAuth login step to set up; decide on this after the first version ships.

## Sources

- Harvard Business Review, "The Value of Keeping the Right Customers" (2014), citing Frederick Reichheld, Bain & Company: https://hbr.org/2014/10/the-value-of-keeping-the-right-customers
- Litmus, "Email Marketing ROI": https://www.litmus.com/resources/email-marketing-roi
- OptinMonster, email marketing statistics, citing Content Marketing Institute 2025 B2B research: https://optinmonster.com/email-marketing-statistics/
- Martinengo L. et al., "Spaced Digital Education for Health Professionals: Systematic Review and Meta-Analysis", JMIR, 2024: https://consensus.app/papers/details/w:1ac5c0bf-aae8-4ab4-a9af-017816820776/?utm_source=claude_desktop
- Price D. W. et al., "The Effect of Spaced Repetition on Learning and Knowledge Transfer in a Large Cohort of Practicing Physicians", Academic Medicine, 2024: https://consensus.app/papers/details/w:26702a87-909e-44cc-88a9-dbdf1aea6bec/?utm_source=claude_desktop
- Monib W. K. et al., "Microlearning beyond boundaries: A systematic review and a novel framework", Heliyon, 2024: https://consensus.app/papers/details/w:2690e25e-76aa-4af7-b95c-feb287c4de33/?utm_source=claude_desktop
- Musheer Z. et al., "Microlearning for Teaching and Learning: A Systematic Review", 2026: https://consensus.app/papers/details/w:87f308b2-18bd-42e4-94f6-28afdbc7fa6b/?utm_source=claude_desktop
- Decap CMS overview and widgets: https://decapcms.org/docs/intro/ , https://decapcms.org/docs/widgets/
- Pagefind: https://pagefind.app/

Note: most of the learning studies are from health-professions education. The direction of the evidence (spacing and practice beat one-time reading) is consistent, but effect sizes for business training may differ.
