# The rope over Haidplatz

![A parachutist over the snowy Haidplatz](site/share.jpg)

A tightrope game thirty metres above a snowy 3D reconstruction of the Haidplatz in Regensburg. It runs in the browser on Three.js and is made for phones.

## Publish

1. Push this folder to a public GitHub repository on the branch `main`.
2. In the repository, open Settings, then Pages. Under "Build and deployment", set Source to "GitHub Actions".
3. Open the Actions tab and run "Deploy to GitHub Pages". Later pushes deploy by themselves.

With the GitHub command line tool:

    git init -b main && git add . && git commit -m "The rope over Haidplatz"
    gh repo create haidplatz-tightrope --public --source . --push
    gh api -X POST "repos/{owner}/{repo}/pages" -f build_type=workflow
    gh workflow run pages.yml

The very first automatic run fails if Pages is not switched on yet. That is harmless; the last command starts it again.

## Run locally

    cd site && python3 -m http.server 8000

Then open http://localhost:8000.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Balance | hold left or right half | A/D or arrow keys |
| Stop and duck | hold both sides | Space |
| Open the parachute, final jump | round button | Space or Enter |
| Steer the parachute, brake | left or right, both | A/D or arrow keys, Space |
| Throw a snowball | lean to aim, Throw button | F, Enter or arrow up |
| Pause | button | P or Esc |

## Where things are

- `site/js/rope.js`: balance physics, hazards, the man with the saw, the jump, cameras. Difficulty is in `LEVELS`; `bag` lists the hazards (w wind, f flock, s snowballs, l lantern, b pigeon, c bells, i ice), `saws`/`need`/`saw` set how often he comes, how many hits he takes and how fast he cuts.
  The jump: `PACKS` parachutes per run, `BEST`/`LATE` opening heights, `RING` target radius.
- `site/js/actor.js`: walker, man with the saw, square canopy (cells, lines, brakes), pigeons, spectators, sparks.
- `site/js/city.js`: loader, shaders, snow, fog, exposure (`uExposure`, `uFog`).
- `site/js/sound.js`: all sound is synthesised.
- `build/`: scripts that turned the generated buildings into `site/assets`. They expect the pipeline's output folders as laid out in the cloud workspace, so they need path changes before they run here.


## Licences

See [credits](site/credits.html) and `site/licenses`. Geodata: Bayerische Vermessungsverwaltung, www.geodaten.bayern.de (data modified), CC BY 4.0. Map data © OpenStreetMap contributors, ODbL. These notices must stay in place.

The game code itself has no licence file yet, so all rights are reserved. Add a `LICENSE` file if others may reuse it.
