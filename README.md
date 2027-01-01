# Level Up

**AI coding skills, rules and plugins, compared on the same task.**

[Live site](https://level-up-lab-red.vercel.app) · [Results method](RESEARCH_FINDINGS.md) · [Contributing](#development)

![Level Up comparing two builds of the same brief, on desktop and mobile, then listing all scores](docs/media/demo.gif)

## Overview

Advice about AI coding add-ons is mostly opinion. Level Up gives each one the same brief, shows what it built next to a plain-prompt baseline, and publishes the checks, time and token counts behind the score. The site is static and needs no model access to run.

## Features

- **Paired live previews** of the same brief, in desktop and mobile widths.
- **Published evidence**: test records and downloadable archives for the recorded runs.
- **Level Up Coach**: a downloadable `SKILL.md` you can give to your own coding agent.
- **Honest reporting**: ties and failures are shown, not filtered out.

## Architecture

```mermaid
flowchart LR
  subgraph Source
    SRC["src/<br/>HTML, CSS, JS fragments"]
    PUB["public/<br/>evidence, downloads, assets"]
    MAP["entries.json<br/>bundle order"]
  end
  SRC --> B["build.py"]
  MAP --> B
  PUB --> B
  B --> DIST["dist/<br/>static site"]
  DIST --> G{"tests/release.py<br/>bundles parse and<br/>evidence is consistent"}
  G -- pass --> V["Vercel"]
```

There is no framework and no backend. `build.py` concatenates source fragments in the order `entries.json` gives, copies `public/` unchanged and refuses unexpected files in `dist/`.

## Tech stack

HTML, CSS and vanilla JavaScript · Python 3.10+ build · Playwright browser checks · GitHub Actions · Vercel

## Getting started

Requires Python 3.10 or later.

```bash
git clone https://github.com/Adhyan-25/Level-Up.git
cd Level-Up
python build.py --serve      # http://127.0.0.1:4173
```

## Development

| To change | Edit |
| --- | --- |
| Introduction, navigation, splash | `src/home`, `src/shell`, `src/arrival` |
| Skill comparison | `src/results` (verdicts), `src/preview` (paired frames) |
| Library, Coach, walkthrough | `src/lab`, `src/coach`, `src/guide` |
| Mascot | `src/mascot` |
| Benchmark inputs | `src/data` and `public/research`, kept in sync |

A source file can include a fragment with `/* INCLUDE folder/name.js */`. The output uses classic scripts so the offline viewer works. A changed score needs a new recorded run.

The camera store comparison lives at `forma/index.html` in the built site, with its sources in `tools/forma`. Local studies are under `public/research`.

## Testing

Vercel runs `python3 tests/release.py` on every push to `main`. GitHub Actions also runs browser checks, which do not delay the deployment.

```bash
python tests/build-preflight.py
python tests/release.py
python tests/coach-v3-contract.py

# browser checks (Node 22 and Google Chrome)
npm install --no-save --no-package-lock --ignore-scripts playwright@1.66.0
node tests/landing-acceptance.cjs
```

The other browser checks are the `tests/*.cjs` files. They use saved snapshots of published results and never send prompts to a model.
