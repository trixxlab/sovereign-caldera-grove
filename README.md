# Sovereign Caldera Grove

**Sovereign Caldera Island** is a browser demo of a 400 × 400 m volcanic island, built on top of [Grove](https://github.com/lewodro/fieldwork) by Vitaliu Mäkinen ([@levelspaced](https://x.com/levelspaced)).

It stretches Grove's procedural world well past its default island: a twin-peak caldera with a crater lake, a carved river canyon and cascading waterfall, a hilltop citadel, a fortified harbor town, a five-arch aqueduct, a lighthouse, sailing boats, seabirds, and a few hundred autonomous islanders. Terrain is split into 25 multi-LOD tiles, and trees (five species, three LODs) plus ground vegetation are instanced so the whole scene stays around 52–66 WebGL draw calls.

![Sovereign Caldera Island, hero view](docs/preview.jpg)

## Run locally

The demo is plain static files and ES modules, so it needs to be served over HTTP (opening `index.html` from the filesystem will not load the modules). No build step and no install.

```bash
git clone https://github.com/trixxlab/sovereign-caldera-grove.git
cd sovereign-caldera-grove
python3 -m http.server 8080
```

Then open <http://127.0.0.1:8080/>.

Any static server works, for example `npx serve .`.

### Controls

- Drag to orbit, scroll to zoom.
- **Cameras:** Hero Caldera, Citadel & Falls, Harbor Town, Aerial 400m, Storm Lighthouse.
- **Weather:** Golden, Overcast, Rain, Storm, Snow.
- Press `H` to hide or show the HUD.

### URL options

| Parameter | Effect |
| --- | --- |
| `shot=hero\|citadel\|harbor\|aerial\|storm` | Start on a camera preset |
| `mood=golden\|overcast\|rain\|storm\|snow` | Start on a weather preset |
| `cinematic=1` | Hide the HUD |
| `manual=1` | Pause the automatic camera so a preset stays fixed |

Example: `/?cinematic=1&shot=storm`

## GitHub Pages

Because everything is static and uses relative paths, the repository can be published as-is: in the repo settings, enable Pages from the `main` branch, root folder. A `.nojekyll` file is included so Pages serves the files unchanged.

## What's in the repo

```
index.html              Page, HUD, camera and weather buttons
grove-world.js          Scene setup, islanders, weather moods, camera presets, render loop
world-terrain.js        400 × 400 m heightfield and 25 multi-LOD terrain tiles
world-shaders.js        Terrain, ocean, waterfall, foliage wind, sky and lighthouse shaders
world-meshes.js         Citadel, harbor, aqueduct, lighthouse, fleet, waterfall, trees and props
fieldwork/              Unmodified files copied from lewodro/fieldwork (see below)
docs/preview.jpg        Preview render of the hero view
```

The `fieldwork/` folder keeps the same paths as the upstream repository and contains only the files this demo imports:

- `fieldwork/grove/world.js` — deterministic hashing used by the terrain and placement
- `fieldwork/grove/people.js` and `fieldwork/grove/ecosystem.js` — Grove's islander simulation
- `fieldwork/grove-weather.js` — AllWeatherJS 0.3.0, bundled by Fieldwork
- `fieldwork/world/vendor/three.module.min.js` — three.js r170
- `fieldwork/LICENSE` — the upstream MIT license, unchanged

Upstream snapshot: `lewodro/fieldwork` commit `8fa4dfa502e04eb93d143b8ae7ca6bbb4a8971ee`.

## Credits

- **Grove / Fieldwork** by Vitaliu Mäkinen ([@levelspaced](https://x.com/levelspaced)) — [github.com/lewodro/fieldwork](https://github.com/lewodro/fieldwork), MIT License. This demo builds on Grove's deterministic hashing, islander simulation and bundled weather module, and would not exist without that project.
- **AllWeatherJS** 0.3.0, copyright (c) 2026 Max Liebscher and AllWeatherJS contributors, MIT License, as bundled in Fieldwork.
- **three.js** r170, copyright (c) 2010-2024 Three.js Authors, MIT License.

## License

MIT. See [LICENSE](LICENSE). The original Fieldwork copyright notice is kept there and in [`fieldwork/LICENSE`](fieldwork/LICENSE).
