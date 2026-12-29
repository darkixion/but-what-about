# But What About: design

Status: approved 2026-12-29
Date: 2026-12-29

Items marked **(asked for)** came from the project owner. Items marked **(my call)** are proposals they can change.

## What it is and why

A website that catalogues arguments against veganism, the rebuttals to them, and the sources behind those rebuttals.

The site exists to show that a vegan diet is healthy, by answering the arguments used against it (asked for after launch). It is a reference that anyone can browse (asked for, changed after approval). People do use it in debates, so answers must be quick to find, but the site should not present itself as a tool for winning arguments.

Two things follow from that:

- **Speed.** The short answer comes first on every card.
- **Trust.** A wrong citation is worse than none, because readers may repeat it.

## Goals

1. Pick an aspect (heme iron, oxalates) and quickly see every argument about it, the rebuttals and their sources (asked for).
2. Every argument says up front which part of it is true (asked for).
3. Every citation shows whether it was checked and what the check found (my call).
4. The first set of content comes from YouTube rebuttal videos (asked for).
5. Modern, responsive and accessible, on the latest version of each tool (asked for).

## Not in this version

- Accounts, comments, or submitting arguments through the site.
- AI-generated answers on the site.
- Languages other than English.
- Putting the site online. The build produces a folder any static host can serve. Choosing a host and buying a domain are the owner's decisions. The build must also work on GitHub Pages, including under a path such as `/vegfacts/` (the owner asked about this after approving the design).

## What would make it a failure

- A study cited for something it does not say.
- An answer that needs scrolling or reading a paragraph before it is useful.
- Transcript text republished on the site or in the repo.
- Hiding the points where the other side is right.

## Name

**But What About** (my call). These arguments usually start that way, and it doubles as the search prompt: "But what about *oxalates*?" No registration was found for butwhatabout.org on 2026-12-29. A registrar needs to confirm that. The folder stays `vegfacts` unless the owner renames it.

## Approaches considered

| Approach | For | Against |
|---|---|---|
| **A. Static site, content as files in the repo, search in the browser (chosen)** | Instant results, works on bad signal, every change tracked, almost no upkeep | Adding content means editing files |
| B. Database and server | Logins, submissions, editing in the browser | Slower on weak signal, more to maintain |
| C. AI chat | Copes with any phrasing | Can invent a study |

The owner left the stack open. A was presented as the pick, and they did not object.

## Pages

**Home.** A search box, "But what about ___", is the first thing on the page. Below it, every aspect grouped as Nutrition, Health, Environment, Ethics and Practical. Typing filters aspects and arguments together, and **each matching argument shows its *short answer* line right in the results**, so the answer can appear without a tap. Search knows other wordings: "ferritin" and "anaemia" find Iron. The page never moves focus by itself, because that disorients screen reader users.

**Aspect page** (`/iron`). Every argument on the aspect, one card each:

```
"Plant iron is barely absorbed"
 SHORT ANSWER  The case in a sentence or two.
 TRUE PART     What the argument gets right.
 ▸ 3 rebuttals   ▸ 4 sources
 [Copy answer + sources]
```

Rebuttals and sources open in place. "Open all" expands the page. With everything closed, each card shows only the claim, *short answer* and *true part*, so several fit in a short scroll.

**Argument page** (`/arguments/plant-iron-absorption`). The same card, opened, at its own address for sharing. An argument that belongs to two aspects has one page and appears under both.

**Sources page.** Every study, its check result and where it is used.

**How this works page.** How sources are checked, that the rebuttals come mainly from vegan creators, and that this is not medical advice.

**Copy answer + sources** puts the short answer, the source titles with links, and the page address on the clipboard as plain text.

## Content model

One file per aspect, argument, source and video. The build fails if a required field is missing or a link between files is broken.

- **Aspect:** name, group, other wordings, short description.
- **Argument:** the claim as people say it, other wordings, aspects, *short answer* (40 words at most), *true part* (50 words at most), rebuttals. The true part is required, and has its own citation when it states a fact. If no part was found to be true, it says so plainly; a concession is never invented.
- **Rebuttal:** headline, explanation (120 words at most), video moments (video and start time), citations. Each is marked **Evidence** or **Reasoning**. Ethical rebuttals are often reasoning and need no study.
- **Citation:** which source, what it is cited for, whether the video cited it or it was added later, the check result, what was read (abstract, full text or page), and a note.
- **Source:** title, authors or organisation, year, publisher or journal, type (trial, cohort, review, official report, dataset, book), and a DOI, PubMed or web link.
- **Video:** title, channel, date, link, and whose claim it answers when the video says so.

The check result belongs to the **citation**, not the source, because one study can support one claim and not another.

## Collecting the content

**Videos.** About 50 (my call), chosen by title and topic from Danny Ishay, Mic the Vegan, Ed Winters and Dr. Matthew Nagra, who have about 1,600 between them. Humane Hancock, Nutrition Made Simple and NutritionFacts.org fill gaps. Livestreams and long podcasts are skipped where a shorter video covers the point.

**Who does the work.** Claude reads the transcripts and writes the entries during the build. No paid AI service or key is involved.

**Aspects.** At least 25, with roughly 60 arguments between them (my call), always including iron and oxalates. The rest come from: other antinutrients, protein, B12, omega-3, calcium and bones, zinc, iodine, choline, creatine and taurine, soy and hormones, cholesterol, supplements, pregnancy and children, ex-vegans, processed plant foods, crop deaths, grazing land, regenerative farming, soy and deforestation, water use, plant pain, nature and evolution, the food chain, humane slaughter, personal choice, culture and tradition, cost, and whether one person matters. An aspect is left out if no chosen video answers it properly.

**What the test fetches showed:**

- YouTube returned "too many requests" when transcripts were fetched in parallel. They are fetched one at a time, and the script can resume.
- Captions are automatic and get names and terms wrong ("phytates" became "Fates"). Names, numbers and study titles come from the study record, never from the transcript.
- Captions do not name speakers. Response videos mix both sides, so each claim is attributed only after reading around it.
- The Mic the Vegan videos tested list studies in the description. The Danny Ishay and Dr. Nagra ones do not, so their studies are traced from what is said.

**When a video names no study.** Rebuttals always come from the videos. If a factual one has no traceable source, a study that supports it may be searched for and added, marked "Added by us, not cited in the video" (my call). If none is found, the rebuttal is left out.

**Adding more later.** The README explains how to fetch a video, write an entry and run the checks.

**Copyright.** Transcripts stay in a local folder that git ignores. Everything on the site is written fresh, with links to the moment in the video.

## Checking sources

For each citation: find the study in PubMed or Crossref, confirm title, authors and year, look for a retraction, read the abstract (and the full text when it is free and the claim depends on detail), then compare it with the claim **as worded on the site**. Official reports and datasets, common for environmental claims, are opened and read at the page being cited.

| Label | Meaning |
|---|---|
| Confirmed | What was read supports the claim as worded |
| Partly supports | It supports something narrower; the note says what |
| Not confirmed | The study could not be found or read |

- If a source contradicts a rebuttal, the rebuttal is corrected or left out. Omissions are listed in `docs/left-out.md` with the reason.
- A retracted study is never cited as support.
- The *short answer* never rests only on a "Not confirmed" citation.
- Claude does these checks, mostly from abstracts. The "How this works" page says so.

## Accessibility (asked for)

Target: WCAG 2.2 AA (my call).

- Everything works by keyboard, with visible focus and a skip link.
- Search is a labelled input with a plain list of links under it. The number of results is announced to screen readers.
- Expanding sections use the browser's own `details` element.
- Check results use words and an icon, never colour alone.
- Tap targets are at least 44 by 44 pixels. Text can be enlarged to 200% without loss.
- Contrast meets AA in light and dark. Reduced-motion settings are respected.
- Without JavaScript, browsing and reading still work. Only search and copy need it.

## Stack

Latest stable versions (asked for), as published on 2026-12-29: Astro 7.5, TypeScript 7.1, Tailwind CSS 4.3, MiniSearch 7.3 for search, Vite PWA for offline use, Vitest 5.1, Playwright 1.66 and axe for tests. Node 26 is already installed.

**One exception.** Astro's template checker (`@astrojs/check` 0.9.12) does not accept TypeScript 7. The project uses TypeScript 7, logic lives in `.ts` files checked by it, and the template checker runs from its own folder with TypeScript 6 until it catches up.

The site is saved on the device after the first visit, so it opens without signal.

## Done means

- At least 25 aspects are live, including iron and oxalates.
- Every argument has a *short answer*, a *true part* and at least one rebuttal. Every citation has a check result.
- Typing "plant iron" on the home page shows an answer without a tap.
- On a 375 by 812 pixel phone screen, the first *short answer* on every aspect page is visible without scrolling.
- Search results update within 50 milliseconds of a keystroke.
- After one visit, the site opens and searches offline.
- Automated accessibility checks report no violations on every page type in light and dark, and a keyboard-only run through the main journey works.
- Content checks, unit tests, browser tests and the build all pass.

## Left to the builder

Visual design, file layout, component structure, search ranking, exact wording, the final choice of videos, and how the service worker caches files.
