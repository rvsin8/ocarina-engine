# PAPA: The Last Light of Karwal

[Play all eight chapters](https://ocarina-engine.vercel.app/). On iPhone, open this address in Safari, turn the phone sideways and tap **Begin**. If a save exists, choose **Continue** or **Journeys** and an empty slot. Use the left circle to walk, drag on the right to look and tap the large button to interact. Tap a dialogue answer directly. **Menu → Save and close** keeps the checkpoint in that browser. Keep using the same browser and address. The separate `/papa-preview` page shows an earlier art study.

A third-person 3D adventure in eight chapters that runs in the browser. An old man comes home to a village in Punjab for Lohri. His sister, his son and
the children on the lane each hold a different piece of what he left out of his stories.

![The reunion](docs/evidence/papa/reunion.jpg)

Karwal is a real village, laid out from open survey data ([what is surveyed and what is not](docs/KARWAL_GEODATA.md)). The family and everything they say are fiction.
People speak Punjabi, with English beneath.

[Design](docs/papa/DESIGN.md) · [Art bible](docs/papa/ART_BIBLE.md) · [How it is drawn](docs/papa/GRAPHICS.md) · [What was tested, and what was not](docs/papa/EVALUATION.md) · [Where the assets came from](docs/papa/ASSETS.md)

In the campaign you need the stick, the view and one button: Space, A, or the large button on a phone. C whistles.

## The winter tale: Ember of Lantern Cove

The first game in this repository is kept whole. It is the story Papa tells his son, and it opens from the Lohri fire in Chapter 1 or from the title screen. Someone has stolen the ember from the Great Lantern on the night of a
reunion festival. You are Papa, the village elder, who has told the old story of the Hollow every winter. Cross Amber Downs, get
inside it, and bring the ember home.

The movement, camera, lock-on and sword fighting follow the engineering of *Ocarina of Time*, studied through the public
decompilation and written again from scratch. All art, music, maps, text and characters are original.

![Lantern Cove by day](docs/images/village.jpg)

| | |
|---|---|
| ![Amber Downs](docs/images/field.jpg) | ![The Hollow Warden](docs/images/boss.jpg) |
| ![Papa, the hero](docs/images/hero.jpg) | ![The festival after the ending](docs/images/dusk.jpg) |

## Run it

Needs Node 20.9 or newer.

```sh
npm install
npm run dev      # development server at http://localhost:3000
npm run build    # static site in apps/web/out
```

The build is plain static files. Any web host can serve `apps/web/out`.

## Controls

| Action | Keyboard and mouse | Gamepad (standard layout) |
|---|---|---|
| Move (hold Shift to walk) | WASD or arrows | Left stick |
| Look | Mouse | Right stick |
| Lock on | Q, L or middle click | LB / LT |
| Attack, hold for a spin | Left click or J | X |
| Shield | Right click or K | RB / RT |
| Action: talk, open, climb, roll | Space or E | A |
| Use item / next item | F / R | Y / D-pad up |
| Eat a snack | H | D-pad down |
| Camera behind you | C | Right stick click |
| Pause and save | Esc | Start |

While locked on, Action plus a direction hops sideways or flips back. On a phone these are buttons on the right.
The arrow marks the next available lock-on target; in press-once mode, press the target button again to switch. A red edge warns when health is low.
F3 shows the debug overlay: enemy states, hit volumes and frame timing.

## Tests

```sh
npm test              # simulation tests, including a bot that finishes the whole quest (about 10 s)
npm run build && npm run test:browser   # real key presses in headless Chromium (about 2 to 3 min)
npm run measure       # prints how far the hero runs, rolls, jumps and turns
npm run typecheck
```

`npm run test:browser` needs a browser once: `npx playwright install chromium`.

## Deploy to Vercel

Import the repository, set **Root Directory** to `apps/web`, and leave everything else alone. No environment variables are needed.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the pieces fit together, and how to add to them
- [Reverse engineering notes](docs/REVERSE_ENGINEERING.md): what the original does and what we built instead
- [Gameplay fidelity](docs/GAMEPLAY_FIDELITY.md): measured movement, and known differences
- [Character references](docs/CHARACTER_REFERENCES.md): who is in the game and how they were made
- [Roadmap](docs/ROADMAP.md) and [development log](docs/DEVELOPMENT_LOG.md)
- [Karwal-inspired art direction](docs/KARWAL_VISUALS.md): original courtyard, reunion textiles and agricultural field design

## Content rules

- No Nintendo code, art, music, maps or text is in this repository. `npm run references` clones the two technical references into
  a git-ignored folder for study only.
- The photographs behind the characters are private and must never be committed. `.gitignore` blocks the obvious paths.
