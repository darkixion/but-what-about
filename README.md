# But What About

Veganism means avoiding using or harming animals, as far as is practical, and a well-planned vegan diet is a healthy choice for adults. This site takes the common arguments against veganism one at a time, each with a short answer, the part that is true, the rebuttals and the studies behind them.

Live at https://darkixion.github.io/but-what-about/

The site is static. Every argument is a file in this repo, search runs in the browser, and the whole site is saved on a visitor's device after the first visit, so it works offline.

## Running it

You need Node 24 or later.

```bash
npm install
```

```bash
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site at http://localhost:4321 |
| `npm run build` | Checks the content and builds the site into `dist/` |
| `node scripts/link-pictures.ts` | After a build, draws the picture shown with each shared link. Publishing does this for you |
| `npm run preview` | Serves the built site, including offline support |
| `npm run check:content` | Checks every entry for missing parts, broken links between files, length and house style |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Runs the browser and accessibility tests. The first time, run `npx playwright install chromium` |
| `npm run check` | Runs all the checks |
| `node scripts/check-links.ts` | Requests every study and video link. A few publishers refuse scripts, so open those by hand |

## Adding an argument

Entries live in `src/content/`, one file each. The file name is the address: `arguments/humane-meat.yaml` becomes `/arguments/humane-meat`. The fields are described in `src/lib/schema.ts`, and an existing file is the best example to copy.

1. **Fetch the video.** This needs [uv](https://docs.astral.sh/uv/). It saves the captions in `.transcripts/`, which git ignores, and creates the video's file. Transcripts belong to the video's owner, so don't commit them. Put `--` before an ID that starts with a dash.

   ```bash
   node scripts/fetch-video.ts VIDEO_ID
   ```

2. **Find the studies.** Give a PubMed ID, a DOI or a title. `--save` creates the source file and keeps the abstract in `.transcripts/abstracts/`. PubMed doesn't label long-term studies of a group, so add `=cohort` for those.

   ```bash
   node scripts/look-up-source.ts --save 24752465=cohort
   ```

3. **Write the argument.** Read the study before you write the claim, and word the claim to fit the study.
4. **Run the checks.** `npm run check:content` names anything that is missing.

### Rules for entries

- **Short answer:** 40 words at most.
- **True part:** 50 words at most, and always there. If nothing in the argument is true, set its kind to `nothing` and say so.
- **Rebuttals:** 120 words at most, each linked to the moment in a video where the point is made.
- **Check results** belong to each citation, because a study can support one claim and not another:
  - `confirmed`: what was read supports the claim as worded.
  - `partly`: it supports something narrower. Add a note that says what.
  - `not-confirmed`: it could not be found or read.
- **Related claims:** up to three are picked automatically from shared topics and words. If they don't fit, list better ones under `related`.
- Take names, numbers and titles from the study, never from captions. Automatic captions get them wrong.
- If a point doesn't hold up, leave it out and add it to `docs/left-out.md`.
- British spelling, no em dashes. The content check catches common slips.
- A topic can name the arguments to show at the top of its page with `first`.
- Search treats US and British spellings as the same word (`src/lib/spelling.ts`), so `aka` needs only one of them.

## Publishing on GitHub Pages

1. Push the repo to GitHub. With a free account, it has to be public.
2. In the repo's settings, open **Pages** and set the source to **GitHub Actions**.
3. Run the "Publish to GitHub Pages" workflow, or push to `main`.

The workflow runs every check first, then builds for the right address, whether that is `username.github.io/repo-name/` or your own domain. If you push before turning Pages on, the workflow fails and nothing is published.

To build for a sub-path somewhere else:

```bash
SITE_URL=https://example.org BASE_PATH=/what-about npm run build
```

## How it fits together

| Path | What is there |
|---|---|
| `src/content/` | The topics, arguments, sources and videos |
| `src/data/nutrient-foods.json` | The best plant sources of each nutrient, picked from [VeganNutrients](https://github.com/darkixion/plant_based_info) by `node scripts/nutrient-foods.ts`. Change the foods, servings or version there and run it again |
| `src/lib/` | Rules, search, links and copied text, all covered by unit tests |
| `src/components/`, `src/layouts/`, `src/pages/` | The site |
| `scripts/` | Tools for fetching videos and checking sources and links |
| `tools/template-check/` | Astro's template checker, kept apart because it doesn't accept TypeScript 7 yet |
| `docs/` | The design, the build plan, the videos used and the points left out |
