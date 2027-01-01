# Level Up

Level Up compares AI coding skills on the same task. This folder contains the editable website and the published evidence. It runs without model access.

## Run locally

From this directory, use Python 3.10 or later.

    python build.py --serve

Open http://127.0.0.1:4173/ in Chrome. Run `python build.py` to build without serving. Only the generated `dist` directory goes to production.

## Edit the site

- Edit the introduction in `src/home/page.html`. The landing, navigation and splash styles live in `src/home`, `src/shell` and `src/arrival`.
- The Piixpal sprite, movement and preferences live in `src/mascot`.
- The skill comparison uses `src/results` for the verdicts and `src/preview` for the paired frames.
- The library, coach and walkthrough each have a folder under `src`. Earlier studies live under `src/studies`.
- Keep the benchmark inputs in `src/data` and `public/research` synchronized. The evidence ZIP contains the frozen graders adapted only for portable starter paths, CSS and workshop starter. A rerun is required to publish a new score.
- Static downloads and third-party assets live in `public`. The build copies them unchanged.

The file order in `entries.json` defines each browser bundle. A source file can include a local fragment with `/* INCLUDE folder/name.js */`. The output uses classic scripts for compatibility with the offline viewer. Build from this directory after each edit.

## Production checks

Vercel builds pushes to main with `python3 tests/release.py`. The build stops if a generated JavaScript bundle fails to parse or the booking, workshop or design evidence checks fail. GitHub Actions separately runs browser checks on pull requests and pushes to main. The browser job does not delay Vercel production deployments.

## Verify

Install Python 3.10+, Node 22 and Google Chrome, then run these from the repository root.

    python tests/build-preflight.py
    python tests/release.py
    python tests/coach-v3-contract.py
    python tests/verify-arena.py dist/research --require-complete
    npm install --no-save --no-package-lock --ignore-scripts playwright@1.66.0

Every `tests/*.cjs` file is a separate browser check. Run one with `node tests/NAME.cjs` after a build. Most also accept a site address, which checks the live site instead. Run `arrival-test`, `pixel-interaction` and `redesign-access` alone, because they measure timing.

The tests use local snapshots of the published results. They never send prompts to a model. The two interrupted design-arena sessions are available for inspection and excluded from all verdicts.

## Camera comparison and local studies

Open `forma/index.html` in the built site for the two camera stores. The original plain prompt, response timing and Blender modeling sources live in `tools/forma`. The rotatable model loads on demand. Its build steps are separate from the static site build.

The five local experiments live under `public/research` in `coach-local`, `compression-local`, `motion-local`, `review-local` and `runtime-local`. Each includes a report and downloadable evidence. The upstream catalog is a new selection of untested projects. These are local studies prepared when the original cloud fixtures were unavailable.

The build validates the planned files and renders the bundles before writing to dist.
