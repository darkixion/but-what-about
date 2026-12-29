# But What About Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fast, accessible, offline-capable static site where someone mid-debate picks an aspect and sees each argument against veganism, what is true in it, the rebuttals, and checked sources.

**Architecture:** Content is YAML files, one per aspect, argument, source and video, validated by shared Zod schemas and a cross-file check that runs before every build. Astro renders every page to static HTML. Search runs in the browser over an index embedded in the home page, and a service worker saves the whole site.

**Tech Stack:** Astro 7, TypeScript 7, Tailwind CSS 4, MiniSearch, Vite PWA, `yaml`, Vitest, Playwright, axe. Scripts run directly on Node 26. `yt-dlp` runs through `uvx`.

**Spec:** `docs/superpowers/specs/2026-12-29-but-what-about-design.md`

> **Changed during the build:** *say this* is now *short answer*, and the site reads as a reference, not as a debating tool. The field `sayThis` is `shortAnswer`, and the class `.say` is `.answer`.

## Global Constraints

- Install every package with `@latest` and commit `package-lock.json`. The only exception is TypeScript 6 inside `tools/template-check/`.
- *Say this*: 40 words at most. *True part*: 50. Rebuttal body: 120.
- Check labels, verbatim: `Confirmed`, `Partly supports`, `Not confirmed`. Added studies are labelled `Added by us, not cited in the video`.
- No transcript text in the repo or on the site. Transcripts live in `.transcripts/`, which git ignores.
- Names, numbers and study titles come from the study record, never from captions.
- Accessibility target is WCAG 2.2 AA. Tap targets are at least 44 by 44 pixels. Meaning never relies on colour alone. The page never moves focus by itself.
- The site must work at a domain root and under a path such as `/vegfacts/` (GitHub Pages). Every internal link goes through `href()`.
- YouTube is fetched one request at a time.
- Requests to PubMed, Crossref and YouTube carry no name, email or project details.
- Nothing is pushed or published.

## Review Focus

1. A full spoken sentence typed into search ("you can't absorb iron from plants") finds the right argument first. Task 5.
2. Misspellings and variants ("oxolates", "anemia" and "anaemia", "b 12") still find the aspect. Task 5.
3. The browser blocks clipboard access: the text appears ready to copy by hand, and this is announced. Task 7.
4. Someone offline opens a page they never visited, or an address that does not exist: they get the page, or a helpful not-found page. Task 7.
5. At 320 pixels wide, or with text at 200%, nothing is cut off and the page does not scroll sideways. Task 6.

## Files

| Path | Responsibility |
|---|---|
| `src/lib/schema.ts` | Zod schemas and their types |
| `src/lib/check-content.ts` | Cross-file rules, pure function |
| `src/lib/load-content.ts` | Reads YAML from disk for scripts and tests |
| `src/lib/search.ts` | Search documents and matching |
| `src/lib/copy-text.ts` | Plain-text answer for the clipboard |
| `src/lib/links.ts` | `href()`, video moment links |
| `src/content.config.ts` | Astro collections using the schemas |
| `src/content/{aspects,arguments,sources,videos}/*.yaml` | The catalogue |
| `src/components/`, `src/layouts/`, `src/pages/`, `src/styles/` | The site |
| `scripts/` | `check-content.ts`, `fetch-video.ts`, `look-up-source.ts` |
| `tools/template-check/` | Template checker with its own TypeScript 6 |
| `tests/unit/`, `tests/e2e/` | Vitest and Playwright |

---

### Task 1: Project, content schemas and content check

**Files:** Create `package.json`, `astro.config.ts`, `tsconfig.json`, `.gitignore`, `tools/template-check/package.json`, `src/content.config.ts`, `src/lib/schema.ts`, `src/lib/check-content.ts`, `src/lib/load-content.ts`, `scripts/check-content.ts`. Test: `tests/unit/check-content.test.ts`, `tests/unit/load-content.test.ts`.

**Interfaces, produces:**

```ts
// schema.ts: strict objects, each exported with its inferred type
Aspect   = { name; group: 'nutrition'|'health'|'environment'|'ethics'|'practical'; aka: string[]; summary }
Citation = { source; for; citedBy: 'video'|'added'; result: 'confirmed'|'partly'|'not-confirmed';
             read: 'abstract'|'full-text'|'page'|'none'; note?; checkedOn }
TruePart = { kind: 'evidence'|'reasoning'|'nothing'; text; citations: Citation[] }
Rebuttal = { headline; body; kind: 'evidence'|'reasoning'; videos: { id; start: number }[]; citations: Citation[] }
Argument = { claim; aka: string[]; aspects: string[]; sayThis; truePart: TruePart; rebuttals: Rebuttal[] }
Source   = { title; authors; year: number; publisher; type: 'trial'|'cohort'|'review'|'other-study'|'report'|'dataset'|'book';
             doi?; pmid?; url; retracted: boolean }
Video    = { title; channel; published; answers? }
// check-content.ts
type Content = { aspects: Record<string, Aspect>; arguments: Record<string, Argument>;
                 sources: Record<string, Source>; videos: Record<string, Video> }
checkContent(content: Content, options?: { allowUnused?: boolean }): { file: string; message: string }[]
// load-content.ts: reports a schema failure as a problem, does not throw
loadContent(dir: string): Promise<{ content: Content; problems: { file: string; message: string }[] }>
```

- [ ] **Step 1:** Create the project files. Scripts: `dev`, `check:content`, `check:types` (`tsc`, then the template checker with `--root .`), `test` (Vitest), `test:e2e`, `build` (`check:content --allow-unused`, then `astro build`), `check` (all of them, with `check:content` at its strictest). `tsconfig.json` extends `astro/tsconfigs/strictest` and includes `.astro/types.d.ts`, `src`, `scripts` and `tests`. Set `build.format: 'file'` and `trailingSlash: 'never'`. Read `site` and `base` from `SITE_URL` and `BASE_PATH`, defaulting to `http://localhost:4321` and `/`.
- [ ] **Step 2:** In `content.config.ts`, give every `glob` loader a `generateId` that strips only the extension. Astro lowercases IDs by default, which breaks YouTube IDs.
- [ ] **Step 3:** Write failing tests. Start from one valid fixture, then one test per rule, each asserting the file and message:
  - an argument naming an unknown aspect; a citation naming an unknown source; a rebuttal naming an unknown video
  - *say this* at 41 words, *true part* at 51, rebuttal body at 121 (the limits themselves pass)
  - an argument with no rebuttals; a rebuttal with no video
  - an evidence rebuttal or evidence true part with no citation
  - an argument with evidence rebuttals whose citations are all `not-confirmed`
  - `partly` or `not-confirmed` without a note; `read: 'none'` with any result other than `not-confirmed`
  - a cited source with `retracted: true`
  - an aspect with no arguments
  - a source or video nothing uses, which passes when `allowUnused` is true
  - an aspect named `arguments`, `sources`, `how-this-works` or `404`
  - `loadContent` keeps the ID `wLrW7KbmHUs` exactly, and reports a file with a misspelled field
- [ ] **Step 4:** Run `npx vitest run`. Expected: FAIL, modules missing.
- [ ] **Step 5:** Implement the schemas, `checkContent` and `loadContent`. `scripts/check-content.ts` prints every problem and exits 1 if there are any. Its `--allow-unused` flag sets `allowUnused`, for the stretch when videos are fetched but not yet written up.
- [ ] **Step 6:** Run `npx vitest run` and `npm run check:types`. Expected: PASS, no errors.
- [ ] **Step 7:** Commit.

### Task 2: Transcript and source tools

**Files:** Create `scripts/fetch-video.ts`, `scripts/look-up-source.ts`, `scripts/lib/captions.ts`, `scripts/lib/records.ts`. Test: `tests/unit/captions.test.ts`, `tests/unit/records.test.ts`.

**Interfaces, produces:**

```ts
captionsToText(json3: unknown): string            // "[m:ss] words" lines, about 30 seconds each
parsePubMed(xml: string): SourceRecord
parseCrossref(json: unknown): SourceRecord
type SourceRecord = { title; authors; year; publisher; doi?; pmid?; abstract?; retracted: boolean }
```

Commands: `node scripts/fetch-video.ts <id...>` and `node scripts/look-up-source.ts <pmid|doi|search words>`.

- [ ] **Step 1:** Write failing tests using small hand-written fixtures: captions group into timed lines and skip empty events; `[1:02:05]` is used past an hour; a PubMed record with publication type `Retracted Publication` gives `retracted: true`; a record without an abstract parses with `abstract` undefined; a Crossref title with `&amp;` is decoded.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. `fetch-video.ts` runs `uvx yt-dlp@latest` for one video at a time, asks only for `en-orig` captions with `en` as fallback, waits 3 seconds between videos, skips IDs already in `.transcripts/`, and on "Too Many Requests" waits 60 seconds and retries twice, then reports the ID. It writes `.transcripts/<id>.txt` (title, channel, date, description, captions) and `src/content/videos/<id>.yaml`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Run both tools for real: video `5Q8PtgBa9k8`, PMID `11010941`. Expected: a transcript with timestamps, and "Adaptation in iron absorption", 2000. Confirm `git status` does not list `.transcripts/`.
- [ ] **Step 6:** Commit.

### Task 3: Choose and fetch the videos

**Files:** Create `docs/video-picks.md`, `src/content/videos/*.yaml`.

- [ ] **Step 1:** List each channel's videos and pick about 50 by title. Cover every candidate aspect in the spec, with two videos per aspect where possible. Prefer videos under 30 minutes that answer a specific claim. Record ID, title, channel and target aspects in `docs/video-picks.md`.
- [ ] **Step 2:** Fetch them in the background with `fetch-video.ts`. Replace any video without captions and note the swap.
- [ ] **Step 3:** Confirm every pick has a non-empty transcript. Commit the picks and video files.

### Task 4: First content: iron and oxalates

**Files:** Create YAML in `src/content/aspects`, `arguments` and `sources`; `docs/left-out.md`.

**The method for every entry (Task 8 uses it too):**

1. Read the whole transcript. List each claim against veganism, who makes it, and each reply with its start time. Read around each passage to tell the two sides apart.
2. Merge the same claim from different videos into one argument.
3. For each factual reply, find the study: the description first, then what is said, then a search. A study found by search is `citedBy: added`.
4. Run `look-up-source.ts`. Read the abstract, or the full text when it is free and the claim depends on detail. Open reports at the page being cited.
5. Write the claim, then ask whether what was read supports **that wording**. Reword to fit the evidence, never the reverse. Set the result and note.
6. Write *true part* from the evidence. Use `nothing` only after looking.
7. Write *say this* last, using only points with a `confirmed` or `partly` citation, or plain reasoning.
8. Log anything dropped, and why, in `docs/left-out.md`.

- [ ] **Step 1:** Write the iron and oxalates aspects using the method, with at least two arguments each. `aka` for iron includes heme, haem, non-heme, ferritin, anaemia and anemia.
- [ ] **Step 2:** Run `npm run check:content -- --allow-unused`. Expected: no problems.
- [ ] **Step 3:** Re-read each citation against its abstract once more, starting from the source instead of the claim. Fix mismatches. Commit.

### Task 5: Search

**Files:** Create `src/lib/search.ts`. Test: `tests/unit/search.test.ts`.

**Interfaces, produces:**

```ts
type SearchDoc = { id: string; kind: 'aspect'|'argument'; title: string; aka: string[]; aspectNames: string[]; sayThis?: string; path: string }
buildDocs(content: Pick<Content, 'aspects'|'arguments'>): SearchDoc[]
createSearch(docs: SearchDoc[]): (query: string) => SearchDoc[]
```

- [ ] **Step 1:** Write failing tests against the real iron and oxalates content plus a small B12 fixture:
  - `plant iron` returns an iron argument with `sayThis` in the first three results
  - `you can't absorb iron from plants` ranks the plant-iron argument first
  - `But what about oxalates?`, `oxolates` and `OXALATE` each return the Oxalates aspect first
  - `anemia`, `anaemia` and `ferritin` find Iron; `b12`, `b 12` and `B-12` find B12
  - empty, spaces only and `???` return `[]`; `zzzz` returns `[]`
  - with 300 generated documents, the slowest of 100 queries takes under 50 ms
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement with MiniSearch: prefix and fuzzy matching, titles and `aka` weighted above aspect names, the "but what about" prompt and common words removed, `b 12` and `b-12` normalised to `b12`.
- [ ] **Step 4:** Run. Expected: PASS. Commit.

### Task 6: Pages and design

**Files:** Create `src/lib/links.ts`, `src/layouts/Base.astro`, `src/styles/global.css`, `src/components/{ArgumentCard,Rebuttal,Citation,CheckLabel,SearchBox}.astro`, `src/pages/{index,[aspect],sources,how-this-works,404}.astro`, `src/pages/arguments/[argument].astro`, `playwright.config.ts`. Test: `tests/unit/links.test.ts`, `tests/e2e/pages.spec.ts`, `tests/e2e/accessibility.spec.ts`.

**Interfaces, produces:** `href(path: string, base?: string): string`; `videoMoment(id: string, start: number): string`, giving `https://www.youtube.com/watch?v=ID&t=SECONDSs`.

- [ ] **Step 1:** Invoke `frontend-design:frontend-design` and settle type, colour and layout for a phone held in one hand during a conversation. Both light and dark follow the device setting.
- [ ] **Step 2:** Write failing unit tests: `href('/iron')` gives `/iron` at base `/`, and `/vegfacts/iron` at bases `/vegfacts` and `/vegfacts/`; `href('/')` gives `/vegfacts/`.
- [ ] **Step 3:** Write failing browser tests. Playwright builds with `BASE_PATH=/vegfacts` and runs phone (375 by 812) and desktop projects in parallel:
  - typing `plant iron` on the home page shows a *say this* line without a click, and the result count is announced in a `role="status"` region
  - clearing the search brings back the aspect list; `zzzz` shows a no-results message and the aspect list
  - on every aspect page on the phone, the first *say this* is fully inside the first screen
  - an aspect page shows claim, *say this* and *true part* while closed; "Open all" opens every `details`
  - each citation shows its label as text, and added studies show the "Added by us" label
  - every internal link on every page resolves; every page has one `h1` and a unique title
  - the sources page lists every source with, for each use, its check label and a link to the argument
  - the how-this-works page says that Claude checked the sources, mostly from abstracts, that the rebuttals come mainly from vegan creators, and that this is not medical advice
  - with reduced motion requested, no element has a running animation or transition
  - with JavaScript off, the home page lists aspects and an aspect page opens its rebuttals
  - at 320 pixels wide, and at 200% text size, no page scrolls sideways
  - axe reports no violations on each page type, in light and dark, closed and opened
  - by keyboard alone: skip link, search, first result, open a rebuttal, reach a source, with focus visible at each stop
- [ ] **Step 4:** Run both suites. Expected: FAIL.
- [ ] **Step 5:** Build the pages. Embed search documents as JSON in the home page so search needs no request. Search is a labelled input above a plain list of links. Expanding sections are native `details`.
- [ ] **Step 6:** Run both suites and `npm run check:types`. Expected: PASS.
- [ ] **Step 7:** Look at every page type at phone and desktop width, in light and dark, and fix what looks wrong. Commit.

### Task 7: Copy and offline

**Files:** Create `src/lib/copy-text.ts`, `src/components/CopyButton.astro`. Modify `astro.config.ts`, `src/layouts/Base.astro`. Test: `tests/unit/copy-text.test.ts`, `tests/e2e/copy-offline.spec.ts`.

**Interfaces, produces:** `copyText(argument: Argument, sources: Record<string, Source>, pageUrl: string): string`

- [ ] **Step 1:** Write failing unit tests: the text is the claim, *say this*, the sources as `Title (year) link`, then the page address, with no markup. A `partly` source carries its note. A `not-confirmed` source is left out. A source used twice appears once. With no sources, there is no "Sources" heading.
- [ ] **Step 2:** Write failing browser tests: the button copies that text and announces "Copied"; when clipboard access is refused, the text appears in a selected, labelled text box and this is announced; after one visit to the home page and with the network off, search works, a never-visited aspect page opens, and an unknown address shows the not-found page.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement. Use the named export `AstroPWAIntegration` from `@vite-pwa/astro` with its `generateSW` option (version 2 dropped the default export and is retiring `workbox`). Precache every page. Set the scope from `base`. A new version takes over on the next page load and never reloads a page someone is reading.
- [ ] **Step 5:** Run both suites. Expected: PASS. Commit.

### Task 8: The rest of the content

**Files:** Create YAML in `src/content/`. Modify `docs/left-out.md`.

Use the method in Task 4. Each step ends with `npm run check:content -- --allow-unused`, a second read of each citation starting from its source, and a commit.

- [ ] **Step 1:** Nutrition
- [ ] **Step 2:** Health
- [ ] **Step 3:** Environment
- [ ] **Step 4:** Ethics
- [ ] **Step 5:** Practical
- [ ] **Step 6:** Delete video files nothing uses and run `npm run check:content`. Expected: no problems, at least 25 aspects and about 60 arguments. If there are fewer, fetch more videos for the gaps. Never pad with weak entries.

### Task 9: Final checks and handover

**Files:** Create `README.md`, `.github/workflows/pages.yml`.

- [ ] **Step 1:** Write the README: running it, adding a video, argument and source, the checking method, and putting it on GitHub Pages.
- [ ] **Step 2:** Add a GitHub Pages workflow that runs `npm run check`, builds with the repository name as `BASE_PATH`, and deploys. Use the latest release of each action. It does nothing until the owner pushes the repo and turns Pages on.
- [ ] **Step 3:** Run `npm run check` on the full content. Expected: every check passes.
- [ ] **Step 4:** Build once at `/` and once at `/vegfacts/`, and confirm that every internal link resolves in both.
- [ ] **Step 5:** Request every source and video link. Fix dead ones. Open by hand any that refuse automated requests.
- [ ] **Step 6:** In a real browser on the full content, measure the time from keystroke to updated results. Expected: under 50 ms.
- [ ] **Step 7:** Go through the spec's "Done means" list and record the evidence for each line. Commit.
