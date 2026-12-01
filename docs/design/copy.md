# UI copy

Author: Wren (ux-designer-apple-hig). Wave 1. Keys match the `[key]` references in `flows.md`. Review voice with Margo (content-strategist).

Rules used: plain words, sentence case, buttons say what happens, errors say what happened and what to do, no blame, no codes. One term per thing: **training** (not course), **agent**, **proposal** (a set of changes an agent suggests), **Approve**, **Send back** (reject), **commit** only where the GitHub commit is the point. `{braces}` are filled in by code; plurals: use "1 file" and "{n} files".

## Global

| Key | String |
|---|---|
| common.close | Close |
| common.back | Back |
| common.tryAgain | Try again |
| common.skip | Skip to main content |
| common.dismiss | Dismiss |
| offline.banner | You're offline. Saved items still open. |
| offline.backOnline | You're back online. |
| offline.needsInternet | Needs internet |
| offline.linkNote | You're offline. This link needs internet. |
| external.link | opens in a new tab (added to link's accessible name) |

## Navigation

| Key | String |
|---|---|
| nav.home | Home |
| nav.library | Library |
| nav.howItWorks | How it works |
| nav.resources | Resources |
| nav.guide | Guide |
| nav.agents | Agents |
| nav.aria.main | Main |
| nav.aria.secondary | Site |
| nav.aria.footer | Footer |
| footer.tagline | Made with Claude agents. Open source. |
| footer.github | The code on GitHub |
| footer.install | How to install |

## Home

| Key | String |
|---|---|
| home.title | The Solo Journal |
| home.tagline | Resources and tools to help you create a profitable business |
| home.intro | Articles, trainings and downloads you can use on your phone, even without signal. |
| home.cta | Browse the library |
| home.cta2 | How it works |
| home.new.title | New this week |
| home.new.error | Couldn't load new items. Check your connection and try again. |
| home.continue.title | Continue where you left off |
| home.continue.button | Continue lesson {n}: {title} |
| home.empty | Nothing here yet. New items will show up as they're published. |
| home.start.title | Start here |
| home.start.library | Read, learn and download from the library |
| home.start.resources | Find the links and docs this app is built on |
| home.start.how | See how the app and its agents work |
| home.lastUpdated | Last updated {date} |

## Install

| Key | String |
|---|---|
| install.android.title | Install the app |
| install.android.body | Open it from your home screen, like any other app. |
| install.android.button | Install the app |
| install.android.done | Installed. Look for The Solo Journal on your home screen. |
| install.android.later | No problem. You can install it any time from the menu. |
| install.error | Couldn't open the install window. Use the steps below instead. |
| install.offline | You're offline. Connect to install. |
| install.ios.title | Add The Solo Journal to your Home Screen |
| install.ios.body | Tap Share, then Add to Home Screen. |
| install.ios.button | Show me how |
| install.ios.step1 | Tap the Share button. It's the square with an arrow pointing up, at the bottom or top of Safari. |
| install.ios.step2 | Scroll down and tap Add to Home Screen. |
| install.ios.step3 | Tap Add. The app now opens from your Home Screen. |
| install.ios.oldNote | On iOS 16.3 or earlier, this only works in Safari. Open this page in Safari first. |
| install.generic.title | Install on your phone |
| install.generic.body | In your browser's menu, choose Install app or Add to Home Screen. |
| install.dismiss | Not now |
| install.dismissed | Okay. We won't ask again for two weeks. |

## Offline page

| Key | String |
|---|---|
| offline.title | You're offline |
| offline.body | This page isn't saved on your phone yet. Connect to the internet to open it, or go to something you already saved. |
| offline.retry | Try again |
| offline.home | Go to Home |
| offline.library | Go to Library |

## Library and items

| Key | String |
|---|---|
| library.title | Library |
| library.search.label | Search the library |
| library.loading | Getting search ready... |
| library.results.count | {n} results (singular: 1 result) |
| library.noResults | Nothing matches. Clear the filters or try another word. |
| library.empty | No items yet. Check back soon. |
| library.error | Search isn't working right now. Try again, or browse the list below. |
| library.filters.button | Filters |
| library.filters.apply | Show {n} results |
| library.filters.reset | Clear filters |
| library.saved.title | Saved for offline |
| library.type.all | All |
| library.type.blog | Blog |
| library.type.article | Article |
| library.type.training | Training |
| library.type.resource | Resource |
| item.minutes | {n} min |
| item.lesson | Lesson {n} of {total} |
| item.reflection.label | Your reflection (saved on this phone only) |
| item.reflection.saved | Saved on this phone. |
| item.download | Download {title}, {type}, {size} |
| item.save | Save for offline |
| item.saving | Saving... |
| item.saved | Saved |
| item.remove | Remove |
| item.save.done | Saved. Opens without internet. |
| item.save.error | Couldn't save. Check your connection and try again. |
| item.save.space | Your phone is out of space for offline files. Remove a saved file and try again. |
| item.download.error | Couldn't download the file. Check your connection and try again. |
| item.next | Next step |
| item.related | Related |

## Resources page

| Key | String |
|---|---|
| resources.title | Resources |
| resources.intro | Every link this project relies on, in one place. |
| resources.group.project | This project |
| resources.group.docs | Official documentation |
| resources.group.tools | Tools |
| resources.github | The code on GitHub. Read it, copy it, change it. |
| resources.mcp | MCP API demo. A live example of the API this project draws on. |
| resources.guide | Guide. Step-by-step setup and deploy. |

## Pages: How it works (copy for /how-it-works/)

Page title (h1): `How it works`
Intro: `The Solo Journal is a phone-friendly app for your library of articles, trainings and downloads. It comes with a team of AI agents that help you write and update it. You stay in charge of every change.`

1. h2 `A simple app that works offline`
   `The Solo Journal is a static web app. That means every page is built ahead of time, so it opens fast and works with weak signal. You can add it to your phone's home screen and it behaves like any other app.`
2. h2 `Agents with their own jobs`
   `Each agent is a specialist, like an editor, a designer or a security reviewer. Each one has its own AI model, its own personality and its own folder of reference notes to read first. Open the Agents tab to see who is on the team and chat with any of them.`
3. h2 `You approve every change`
   `Agents never change the site on their own. The steps are always the same:`
   ordered list: `An agent proposes a change.` / `You see exactly what would change, line by line.` / `You tap Approve, or Send back.` / `Approve saves the change to GitHub.` / `GitHub tells Netlify, and Netlify updates the site in about a minute.`
   `If something is wrong, you can roll back to the last version from Netlify.`
4. h2 `Only you can sign in to Agents`
   `The Agents area asks you to sign in with Supabase, using your email and password or your Google account. Only accounts marked as super admin get in. Everyone else sees a short "not authorized" message and nothing else.`
5. h2 `Your secrets stay secret`
   `Passwords and keys are never written into the app or into GitHub. They live only in Netlify's environment variables, where just the server code can read them. Your phone never sees them.`
Closing line with two links: `Ready to set it up? Read the Guide.` and `See every link the project uses on the Resources page.`

Keys: `how.title`, `how.intro`, `how.s1.title`, `how.s1.body` ... `how.s5.body`, `how.steps.*` (the five list items), `how.rollback`, `how.cta.guide` ("Ready to set it up? Read the Guide."), `how.cta.resources` ("See every link on the Resources page.").

## Guide page (headings only; Penn writes the body)

| Key | String |
|---|---|
| guide.title | Guide |
| guide.intro | Set up and deploy your own Solo Journal, step by step. |
| guide.before | Before you start |
| guide.jump | Jump to a step |
| guide.copy | Copy |
| guide.copied | Copied |
| guide.step1 | 1. Copy the code from GitHub |
| guide.step2 | 2. Create the site on Netlify |
| guide.step3 | 3. Add your environment variables |
| guide.step4 | 4. Create your Supabase project and make yourself super admin |
| guide.step5 | 5. Create a GitHub token |
| guide.step6 | 6. Add your Anthropic API key |
| guide.step7 | 7. Deploy |
| guide.step8 | 8. Install on your phone |
| guide.step9 | 9. Try the Agents area |
| guide.step10 | 10. Roll back a change |

## Agent Console: sign in

| Key | String |
|---|---|
| signin.title | Sign in to Agents |
| signin.intro | This area is for the site owner. |
| signin.email | Email |
| signin.password | Password |
| signin.showPassword | Show password |
| signin.submit | Sign in |
| signin.submitting | Signing in... |
| signin.success | Signed in. |
| signin.or | or |
| signin.google | Continue with Google |
| signin.redirecting | Taking you to Google... |
| signin.noAccount | No account? Accounts are made by the site owner in Supabase. The Guide shows how. |
| signin.error.credentials | That email and password don't match. Check them and try again. |
| signin.error.email | Enter your email, like name@example.com. |
| signin.error.password | Enter your password. |
| signin.error.rateLimit | Too many tries. Wait a minute and try again. |
| signin.error.google | Google sign-in didn't finish. Try again, or use your email and password. |
| signin.error.network | Couldn't reach the server. Check your connection and try again. |
| signin.offline | You're offline. Signing in needs a connection. |
| signout.button | Sign out |
| signout.done | Signed out. |
| console.checking | Checking your sign-in... |
| console.checking.error | Couldn't reach the server. Check your connection and try again. (shown after 8 seconds or on failure, with a Try again button) |
| console.title | Agents (page title) |
| signin.noAccount.link | The Guide shows how. (link text; shown right after signin.noAccount, which in code ends at "...in Supabase.") |

## Agent Console: not authorized

| Key | String |
|---|---|
| notauth.title | This account can't use Agents |
| notauth.body | You're signed in as {email}, but only the site owner can open this area. If that's you, sign in with the owner account. |
| notauth.signout | Sign out |
| notauth.home | Back to Home |
| notauth.offline | You're offline. You'll be fully signed out when you reconnect. |

## Agent Console: agent list

| Key | String |
|---|---|
| agents.title | Agents |
| agents.subtitle | Pick an agent to chat with. |
| agents.id | Id |
| agents.model | Model: {model} |
| agents.knowledge | Knowledge ({n} files) |
| agents.knowledge.docs | Reference notes |
| agents.knowledge.examples | Examples |
| agents.personality.more | Show more |
| agents.personality.less | Show less |
| agents.chat | Chat with {firstName} |
| agents.loading | Loading agents... |
| agents.empty | No agents found. Check that the .claude/agents folder is in your repository. The Guide explains how. |
| agents.error | Couldn't load the agents. Try again. |
| agents.offline | You're offline. Agents need a connection. |
| agents.signedInAs | Signed in as {email} |
| agents.list | Agents (accessible name of the list) |
| agents.guideLink | Open the Guide |
| notauth.someone | this account (fallback when the email is unknown) |
| common.error | Error (accessible name of an inline error group) |
| common.opensNewTab | (opens in a new tab) (visually hidden, after external link text; leading space) |

## Agent Console: chat

| Key | String |
|---|---|
| chat.title | Chat with {firstName} |
| chat.back | Agents |
| chat.you | You (name on the owner's message bubbles) |
| chat.agentFallback | The agent (used only if an agent has no first name or id) |
| chat.conversation | Conversation (accessible name of the message list) |
| chat.composer.default | Message |
| chat.composer.label | Message to {firstName} |
| chat.send | Send |
| chat.stop | Stop |
| chat.stopped | Stopped |
| chat.replying | {firstName} is replying. |
| chat.replied | {firstName} replied. |
| chat.jump | Jump to latest |
| chat.empty | Ask {firstName} for help. For example: |
| chat.suggest1 | What can you help me with? |
| chat.suggest2 | Draft a short blog post about pricing. |
| chat.suggest3 | Check the library for gaps. |
| chat.error.generic | Something went wrong and the reply stopped. Try again. |
| chat.error.declined | {firstName} can't help with that request. Try rewording it. |
| chat.error.cutoff | The reply was cut off because it got too long. |
| chat.continue | Keep going |
| chat.continue.prompt | Please continue. (sent as the owner's message) |
| chat.error.budget | The daily limit for AI use has been reached. It resets tomorrow. |
| chat.error.rateLimit | You're sending messages too fast. Wait a minute and try again. |
| chat.error.busy | Another reply is still running, maybe in another tab or on another device. Wait for it to finish, then try again. |
| chat.error.offline | You're offline, so the reply stopped. Connect and try again. |
| chat.retryIn | You can try again in {n} seconds. |
| chat.offline | You're offline. Your draft is kept. Connect to send it. |
| chat.handoff.title | This is taking a while |
| chat.handoff.body | {firstName} did part of the work. Anything already proposed is saved. Choose Keep going and {firstName} carries on in this chat. |
| chat.handoff.continue | Keep going |
| chat.handoff.announce | {firstName} needs more time. You can keep going. |
| chat.handoff.prompt | Please continue where you left off. (sent hidden; not shown as a message) |

Wave 3: the `job.*` strings (running, done, paused, continue, error, offline) are removed. v1 has no background jobs (ADR 0003 section 6); "Keep going" continues in the same chat. Bring them back only with the job feature.

## Agent Console: proposal, review, approve

| Key | String |
|---|---|
| proposal.ready | Proposal ready. |
| proposal.card.title | {firstName} proposed {n} changes (singular: 1 change) |
| proposal.card.review | Review changes |
| proposal.card.rejected | Sent back |
| proposal.card.conflict | The site changed. This proposal needs a redo. |
| proposal.card.committing | Publishing... |
| proposal.card.published | Published |
| proposal.viewCommit | View commit on GitHub |
| review.title | Review {n} changes |
| review.from | From {firstName}, {time} |
| review.file.create | New |
| review.file.update | Changed |
| review.file.delete | Deleted |
| review.file.stale | This file changed on the site after it was proposed. |
| review.file.warning | Check this file |
| review.file.counts | {a} added, {r} removed |
| review.diff.added | Added:  (hidden text, trailing space is part of the string) |
| review.diff.removed | Removed:  (hidden text, trailing space) |
| review.diff.unchanged | Unchanged:  (hidden text, trailing space) |
| review.diff.blank | blank line (hidden text for an empty diff line, after the Added/Removed/Unchanged prefix, so it is read as "Unchanged: blank line") |
| review.diff.line | Line  (hidden text before the first line number of each block, trailing space) |
| review.diff.region | Diff for {path} (accessible name of the scrollable diff region) |
| review.files | {n} files (singular: 1 file). Accessible name of the file list. |
| review.file.bytes | {n} bytes (singular: 1 byte). Part of the visible diff header. |
| review.file.kb | {n} KB. Used from 1000 bytes up, where 1 KB = 1000 bytes; {n} has at most one decimal (for example "1.5 KB"). Part of the visible diff header, in place of review.file.bytes. |
| review.back | Back to chat |
| review.stale.prompt | The site changed after your proposal, so approving may not work. Please read the current files again and propose the change again. (sent as the owner's message; used by the redo button in the stale notice) |
| review.diff.gap | ... {n} unchanged lines |
| review.expand | Show all {n} changed lines |
| review.skipToActions | Skip to Send back and Approve |
| review.approve | Approve... |
| review.reject | Send back |
| review.rejecting | Sending back... |
| review.rejected | Sent back to {firstName}. |
| review.reject.error | Couldn't send it back. Try again. |
| review.discard | Discard this proposal |
| review.loading | Loading the changes... |
| review.error | Couldn't load the changes. Try again. |
| review.error.offline | You're offline. Connect to load the changes. |
| review.stale | The site changed since this was proposed, so approving may not work. Ask {firstName} to redo it. |
| review.warnings | Check this file before you approve. It has HTML the site doesn't normally need: {list}. If you didn't expect that, send it back. |
| review.conflict.prompt | The site changed after your proposal, so it can't be published. Please read the current files again and propose the change again. (sent as the owner's message) |
| review.committing | This proposal is being published right now. |
| review.empty | This proposal has no changes. |
| review.offline | You're offline. Approving and sending back need a connection. |
| review.conflict | The site changed after this was proposed. Ask {firstName} to redo it. |
| review.conflict.redo | Ask {firstName} to redo it (also the button inside the stale notice) |
| review.conflict.notApplicable | This change couldn't be applied to the site, so nothing was published. You can ask for a redo. (shown when GitHub refuses the commit itself; no {firstName}, so the code needs no new variable) |
| review.rejectedPath | This proposal touches files agents aren't allowed to change. Nothing was published. |
| review.alreadyApproved | This was already published. |
| review.alreadyRejected | You already sent this back. |
| confirm.title | Approve and publish? |
| confirm.body | {n} files will be committed to the site on GitHub. The site redeploys in about a minute. You can roll back from Netlify. |
| confirm.body.one | 1 file will be committed to the site on GitHub. The site redeploys in about a minute. You can roll back from Netlify. |
| confirm.cancel | Cancel |
| confirm.approve | Approve and commit {n} files (singular: Approve and commit 1 file) |
| confirm.approving | Committing... |
| confirm.offline | You're offline. Approving needs a connection. |
| confirm.warnings | {n} files have warnings. Check them before you approve. (singular: 1 file has a warning. Check it before you approve.) |
| confirm.error.network | Couldn't reach the server. Try again. If it was already published, we'll show that instead. |
| confirm.error.generic | Something went wrong and nothing was published. Try again. |
| result.title | Committed {n} files (singular: Committed 1 file) |
| result.body | Deploying now. The site updates in about a minute. |
| result.deploying | Deploying... (status text beside the spinner; replaced by result.mayBeLive after 3 minutes) |
| result.committed | Committed {n} files. Deploying now. |
| result.mayBeLive | The site should be live now. |
| result.openSite | Open the site |
| result.backToChat | Back to chat |
| result.statusError | Committed, but we couldn't check the deploy. Open the site in a minute to see it. |

## Agent Console: session expired

| Key | String |
|---|---|
| session.expired.title | Please sign in again |
| session.expired.body | Your session ended. Sign in to carry on. |
| session.expired.body.proposal | Your session ended. Your proposal is saved. |
| session.expired.signin | Sign in |

Wave 3: `session.expired.lost` and `lostNoList` are removed. v1 has no pending-proposals list, and the old line "Sign in, then ask the agent to show it again" promised something not verified. Use `.body.proposal` only when a proposal is open or in the chat; otherwise `.body`.

## Agent Console: console-wide

| Key | String |
|---|---|
| console.offline | You're offline. Chats and approvals need a connection. |

The console uses this instead of `offline.banner` ("Saved items still open"): nothing in the console is saved for offline.

## Hero copy (Home page)

Replaced by "Editorial redesign" below. The old h1 "The Solo Journal" is now the hero kicker; the tagline and sub-line are unchanged.

## Editorial redesign (wave 4)

Voice: the owner's (warm, direct, short sentences, "you" and "I"). No hype words, no invented numbers, no claims about results. Italic words are marked with `*asterisks*` here; in the page they are an `<em>`, and the sentence must read well without italics. Kickers are written in sentence case; CSS makes them ALL CAPS.

Decision for the owner: the fourth type is called **Download** (plural "Downloads") on every client-facing surface, instead of "Resource". Reason: the Resources tab is the page of project links, and one word for two things would send people to the wrong page. The content type in the files stays `resource`; only the label changes. To go back, set `library.type.resource` and `type.plural.resource` to "Resource" and "Resources".

### Home

| Key | String |
|---|---|
| home.hero.kicker | The Solo Journal |
| home.hero.title | Build a business that *pays* you well |
| home.tagline | Resources and tools to help you create a profitable business (unchanged; shown under the headline) |
| home.intro | Articles, trainings and downloads you can use on your phone, even without signal. (unchanged) |
| home.cta | Browse the library (unchanged) |
| home.cta2 | How it works (unchanged) |
| home.types.label | Browse by type (accessible name of the nav) |
| type.plural.article | Articles |
| type.plural.blog | Blog |
| type.plural.training | Trainings |
| type.plural.resource | Downloads |
| home.start.title | Start here (unchanged) |
| home.start.lesson | Start lesson 1: {title} (button text on the training card in Start here) |
| home.start.read | Read: {title} |
| home.start.download | Get: {title} |
| home.continue.title | Continue where you left off (unchanged) |
| home.continue.button | Continue lesson {n}: {title} (unchanged) |
| home.featured.title | Latest |
| home.featured.all | See the whole library |
| home.featured.error | Couldn't load the latest items. Check your connection and try again. (replaces `home.new.error` wording; the old key is retired because "New this week" could be untrue) |
| home.mission.kicker | Trainings |
| home.mission.statement | I want you to finish every page knowing your *next step*. Short lessons, plain words, and tools you can use today. |
| home.trainings.all | See all trainings |
| home.downloads.title | Free downloads |
| home.downloads.all | See all downloads |
| home.downloads.file | {type}, {size} (for example "PDF, 240 KB") |
| home.app.title | Get the app |
| home.app.body | Keep The Solo Journal on your phone. It opens fast and your saved items work without signal. |
| home.ready.title | Ready when you are |
| home.ready.body | Pick one thing from the library and start there. |
| home.empty | Nothing here yet. New items will show up as they're published. (unchanged) |

The install strings (`install.*`) are unchanged and are used inside the Get the app band.
`home.new.title`, `home.new.error` and `home.start.library|resources|how` are retired (the old three-tile "Start here" is replaced by three content cards).

Owner to approve: `home.hero.title` and `home.mission.statement` (the two display lines).

### Kickers on cards

| Key | String |
|---|---|
| kicker.article | Article |
| kicker.blog | Blog |
| kicker.training | Training |
| kicker.resource | Download |
| kicker.lesson | Training, lesson {n} of {total} |
| library.type.resource | Download (replaces "Resource"; chips, kickers and the file panel heading use it) |

`kicker.*` equals the matching `library.type.*` label. Remy uses one `TYPE_LABEL` map, not two.

### Library index

| Key | String |
|---|---|
| library.kicker | Library |
| library.hero.title | Find your next *step* |
| library.intro | Articles, blog posts, trainings and downloads. Search, or pick a type. |
| library.type.legend | Type (legend of the tag group; unchanged wording) |

Other Library keys are unchanged.

### Library item

| Key | String |
|---|---|
| item.outcome.label | You'll leave with |
| item.related | Related (unchanged) |
| item.kicker.meta | {kicker} · {n} min |

`title_em`: an optional front-matter word or phrase inside the title that is shown in italic. Use at most one per title, only when it helps the title read well (example: title "Price your first offer", `title_em: first`). Never change the words of the title for it.

### Pages: editorial headers and bands

| Key | String |
|---|---|
| how.kicker | How it works |
| how.hero.title | You stay in *charge* of every change |
| how.band.title | Ready to set it up? (h2 of the closing band; the two links keep `how.cta.guide` and `how.cta.resources`) |
| resources.kicker | Resources |
| resources.hero.title | Every link in *one* place |
| resources.band.title | Need the steps? |
| resources.band.body | The Guide takes you from nothing to a live app. |
| resources.band.button | Read the Guide |
| guide.kicker | Guide |
| guide.hero.title | Set it up, *step* by step |
| guide.band.title | All set up? |
| guide.band.body | Open Agents and say hello. |
| guide.band.button | Open Agents |

Page intros (`how.intro`, `resources.intro`, `guide.intro`) are unchanged and sit under the h1 as the lede.

### Footer

| Key | String |
|---|---|
| footer.name | The Solo Journal |
| footer.tagline.site | Resources and tools to help you create a profitable business |
| footer.col.read | Read |
| footer.col.app | The app |
| footer.tagline | Made with Claude agents. Open source. (unchanged; small print) |
| footer.github | The code on GitHub (unchanged) |
| footer.install | How to install (unchanged) |

Links in "Read": `nav.library`, `type.plural.article`, `type.plural.blog`, `type.plural.training`, `type.plural.resource`. Links in "The app": `nav.home`, `nav.howItWorks`, `nav.resources`, `nav.guide`, `nav.agents`.
`footer.tagline` keeps its key but is now only the small-print line; the brand tagline is `footer.tagline.site`.

### Not included on purpose

No newsletter or email sign-up copy anywhere: there is no backend for it and no paid email API. "Get the app" and "Browse the library" are the calls to action. If the owner later chooses an email service, that is a new proposal through the orchestrator.

## Booking page (/book/)

Voice: the owner's, first person ("I"), warm, short sentences, no invented numbers, clients, testimonials or results. Italic words are `*asterisks*` here and an `<em>` in the page. Placeholders are HTML comments, shown here in code. Every sentence must read true while the comment is still empty. Review voice with Margo.

Labels in use (kept consistent with Hazel's `next_step` label): `book.cta` on the scheduler button; `book.entry` ("Book a free 20-minute call") on links that lead to `/book/` from Home and from library items; `nav.book` ("Book a call") in the header and the footer.

### Page head and navigation

| Key | String |
|---|---|
| book.meta.title | Book a free 20-minute call (page title; the site name is added as on other pages) |
| book.meta.description | Book a free 20-minute intro call. Get an expert's view of your offer or price, and one clear next step. |
| nav.book | Book a call |
| book.entry | Book a free 20-minute call |

### Hero

| Key | String |
|---|---|
| book.kicker | Book a call |
| book.hero.title | Twenty minutes, and one *clear* next step |
| book.hero.lede | A free call to look at where you are with your offer, and to work out what to do next. You don't need it all figured out. |
| book.cta | Book your free 20-minute call |
| book.cta.hint | (opens booking site) (visually hidden, after the button text; leading space) |
| book.cta.note | You'll go to a separate booking site, where you pick a time that suits you. `<!-- TODO(owner): name the scheduler and the time zone its times are shown in, e.g. "...booking site (Cal.com), which shows times in your own time zone." Do not name either until true. -->` |
| book.soon.tag | Booking opens soon |

### Who it's for

| Key | String |
|---|---|
| book.who.kicker | The call |
| book.who.title | Who it's for |
| book.who.body | This call is for solo business owners who want an expert's view of where they are: shaping a first offer, pricing it, or wondering why it isn't selling. In 20 minutes we look at your situation. You leave with one clear next step, and an honest answer about whether working together makes sense. |

### What we'll cover

| Key | String |
|---|---|
| book.cover.kicker | What happens |
| book.cover.title | What we'll cover in 20 minutes |
| book.cover.1 | **Where you are now.** Tell me what you sell, who it's for and what's happening. I'll ask questions until I can see it clearly. If you've filled in a worksheet or drafted an offer, we'll start from that. |
| book.cover.2 | **What's getting in the way.** It might be the shape of the offer, the price, or how you describe it. We'll find the one thing worth fixing first. |
| book.cover.3 | **What to do next.** We'll pick a single step you can take this week. I'll also tell you honestly whether working together would help. |

### You'll leave with

| Key | String |
|---|---|
| book.leave.title | You'll leave with |
| book.leave.body | One clear next step, and an honest answer about whether working together makes sense. |

### Before the call

Bringing a filled-in worksheet or a draft offer is welcome and entirely optional. Matches the closes of the pricing worksheet and "Draft your first offer".

| Key | String |
|---|---|
| book.prep.kicker | Preparation |
| book.prep.title | Before the call |
| book.prep.intro | None of this is required. If you have a little time, it helps us get further in 20 minutes. |
| book.prep.1 | **Bring your price, or a guess.** If you've filled in the [Pricing worksheet](/library/pricing-worksheet/), bring it and we'll check your price and your reason together. If you haven't, bring the number you have in mind. |
| book.prep.2 | **Bring your offer, however rough.** A one-page offer from the [First offer worksheet](/library/first-offer-worksheet/) is perfect. A few lines in your notes app is fine too, and we'll look at it together and pick your next step. |
| book.prep.3 | **Think of one question.** What would you most like answered by the end? Write it down so you don't forget it on the call. |
| book.prep.details | `<!-- TODO(owner): how we'll talk (video link, phone, other), and the time zone, in one sentence, e.g. "We'll talk on a video call; the link arrives in your confirmation." Add only what is true. -->` |

Link text is the worksheet's name; the links go to the library item pages (where Download and Save for offline live), so no file type or size is shown in the link text.

### Questions you might have

Each question is an `<h3>`, each answer a `<p>`.

| Key | String |
|---|---|
| book.faq.title | Questions you might have |
| book.faq.q1 | Is it really free? |
| book.faq.a1 | Yes. The call costs nothing, and booking it doesn't ask for payment details. `<!-- TODO(owner): confirm the scheduler is set up so it never asks for a card or payment. -->` |
| book.faq.q2 | Is this a sales call? |
| book.faq.a2 | It's an assessment first. I'll look at your situation and tell you what I see. If working together would help, I'll say so and explain what it could look like. If it wouldn't, or I'm not the right person, I'll say that instead. You don't have to decide anything on the call. `<!-- TODO(owner): confirm this describes how you run the call. -->` |
| book.faq.q3 | What if I'm not sure what I need? |
| book.faq.a3 | That's what the call is for. Bring whatever you have: a rough idea, a price you're unsure of, an offer that isn't selling. We'll work out the rest together. |
| book.faq.q4 | How do I reschedule? |
| book.faq.a4 | After you book, the booking site sends you a confirmation. It has a link to change the time or cancel. Please do that as early as you can so someone else can use the slot. `<!-- TODO(owner): confirm your scheduler's confirmation email includes a change or cancel link, and say how far ahead you'd like notice. -->` |
| book.faq.q5 | What happens after the call? |
| book.faq.a5 | You'll have your one next step, and it's yours to take or leave. If we both think working together makes sense, we can talk about that then. `<!-- TODO(owner): what you send after the call (for example a short written recap) and how a follow-up works. -->` |

### Closing band (open)

| Key | String |
|---|---|
| book.band.title | Ready to talk it through? |
| book.band.body | It's free, it takes 20 minutes, and you can come as you are. |
| book.cta | Book your free 20-minute call (same button and URL as the hero) |
| book.cta.note | (same note as under the hero button) |
| book.offline.note | You're offline. This link needs internet. (this is `offline.linkNote`, reused; no new wording) |
| book.offline.back | Back to `book.cta.note` text when online again; announce `offline.backOnline` once |

### Soon state

| Key | String |
|---|---|
| book.soon.title | Booking opens soon |
| book.soon.body | I'm still setting up my calendar. While you wait, you can browse the library, or start with the article on pricing your first offer. |
| book.soon.browse | Browse the library |
| book.soon.read | Read: Price your first offer |

`book.soon.tag` ("Booking opens soon") shows in the hero in place of the button. `book.soon.title` repeats it as the band heading; that is intended (the hero tag is a label, the band is where the next step is).

### Home section (only when booking is open)

| Key | String |
|---|---|
| home.book.kicker | Free intro call |
| home.book.title | Not sure what to do next? |
| home.book.body | Book a free 20-minute call. I'll look at your offer or your price with you and help you find one clear next step. |
| home.book.button | Book a free 20-minute call (= `book.entry`; links to `/book/`) |

### Footer and header

Header (desktop only) and the footer's "The app" column use `nav.book` ("Book a call"). Both link to `/book/`. The current-page rule applies (`aria-current="page"`).

## Accessible names and misc

- Tab bar icons are `aria-hidden`; the label text is the name.
- External links: visible text plus a visually hidden " (opens in a new tab)".
- File links: "{title}, {PDF|DOCX|XLSX}, {size}" (example: "Pricing worksheet, PDF, 240 KB").
- Diff marker column: aria-hidden characters `+` `-`; the hidden words from `review.diff.*` carry the meaning.
- Live-region announcements use the same strings as the visible ones, never different wording.
