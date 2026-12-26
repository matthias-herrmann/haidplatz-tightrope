# The rope over Haidplatz

![A parachutist over the snowy Haidplatz](site/share.jpg)

A tightrope game thirty metres above a snowy 3D reconstruction of the Haidplatz in Regensburg. It runs in the browser on Three.js and is made for phones.

**Play: https://matthias-herrmann.github.io/haidplatz-tightrope/**

Every push to `main` updates the site.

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

- `site/js/rope.js`: balance physics, hazards, the man with the saw, the jump, cameras. Difficulty is in `LEVELS`; `bag` lists the hazards (w wind, f flock, s snowballs, l lantern, b pigeon, c bells, i ice).
  `need` and `saw` set how many hits the man with the saw takes and how fast he cuts, `duel` and `beat` how long and how hard the fight on the rope is, `bliz` the length of the snowstorm.
  The jump: `PACKS` parachutes per run, `BEST`/`LATE` opening heights, `RING`/`INNER`/`BULL` target zones, `HUTS` market huts with warm air.
- `site/js/actor.js`: walker, man with the saw, square canopy (cells, lines, brakes), market huts, pigeons, spectators, sparks.
- `site/js/city.js`: loader, shaders, rope material, snow, fog, exposure (`uExposure`, `uFog`).
- `site/js/sound.js`: all sound is synthesised.
- `build/`: scripts that turned the generated buildings into `site/assets`. They expect the pipeline's output folders as laid out in the cloud workspace, so they need path changes before they run here.


## Licence

| What | Licence |
|---|---|
| Code: `site/js`, `site/*.html`, `build`, `tools`, `.github` | [MIT](LICENSE) |
| Models, textures, pictures: `site/assets`, `site/icons`, `site/share.jpg` | [CC BY 4.0](LICENSE-ASSETS.md), with one exception for the relief on the Neue Waag |
| Third-party parts | their own licences, listed below |

## Third-party licences

| Part | Used for | Licence |
|---|---|---|
| [Bayerische Vermessungsverwaltung](https://geodaten.bayern.de/opengeodata/): 3D building models (LoD2), terrain, laser scans | shape of the buildings, roofs and ground; modified | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors | reference while planning the project; no map extract is included here | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| [ambientCG](https://ambientcg.com/) materials | parts of the plaster, stone, wood, fabric, roof and manhole textures | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Three.js](https://threejs.org/) | 3D engine, in `site/vendor` | [MIT](site/licenses/three.txt) |
| [meshoptimizer](https://meshoptimizer.org/) | decoder for the packed models, in `site/vendor` | [MIT](site/licenses/meshoptimizer.txt) |
| [Grenze Gotisch](https://github.com/Omnibus-Type/Grenze-Gotisch) | title font | [OFL 1.1](site/licenses/grenze-gotisch-OFL.txt) |
| [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) | text font | [OFL 1.1](site/licenses/alegreya-sans-OFL.txt) |

Required credit for the survey data: Datenquelle: Bayerische Vermessungsverwaltung – www.geodaten.bayern.de (data modified), CC BY 4.0.

Other textures were made from the author's own photos or generated in code. All sounds are generated in code.

This is a 3D reconstruction, not an official product. It has no connection to the owners or tenants of the buildings.
