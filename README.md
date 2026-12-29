# PAPA: The Last Light of Karwal

[Play all eight chapters](https://ocarina-engine.vercel.app/) · [Read Eight photographs](https://ocarina-engine.vercel.app/?photos) · [Release checks](docs/papa/RELEASE.md)

![Papa and a child beside a lantern, looking across Karwal at sunset](docs/evidence/papa/rooftop.jpg)

Papa comes home to Karwal for Lohri. He remembers carrying a lantern through five gates at the canal. His son has one question. **Who held the gates?**

Walk the lanes of a village in Punjab, ride a bicycle to the fair and drive a yellow cab in New York. What you promise before you leave, what you send home and whose account you write down follow you back to the village.

**On a phone** open the game in Safari or Chrome, turn the screen sideways and tap **Begin**. Walk with the left circle, drag on the right to look and tap the large button to interact. Tap a reply to choose it. On a keyboard use WASD, the mouse, Space and C to whistle.

**On iPhone** open [Papa in Safari](https://ocarina-engine.vercel.app/), tap **Share → Add to Home Screen**, leave **Open as Web App** on if shown, and tap **Add**. Launch Papa from its icon before starting a journey. The Home Screen app can keep its own saves. An internet connection is required to load the game.

**To come back later** choose **Menu → Save and close** and check that it worked. Return in the same browser at the same address and select **Continue**. **Journeys** lets you keep separate stories. Saves stay on your device. If browser storage is unavailable, keep that tab open.

The 3D game needs WebGL 2. **Eight photographs** is a short illustrated introduction you can read without it. During the game, pause to enlarge the photographs you collect. The separate `/papa-preview` page shows an earlier art study.

![Papa at dusk over the fields of Karwal](apps/web/public/paintings/papa.jpg)

Karwal is a real village, laid out from open survey data ([what is surveyed and what is not](docs/KARWAL_GEODATA.md)). The family and everything they say are fiction.
Punjabi dialogue appears in Gurmukhi with English subtitles.

[Design](docs/papa/DESIGN.md) · [Art bible](docs/papa/ART_BIBLE.md) · [How it is drawn](docs/papa/GRAPHICS.md) · [What was tested, and what was not](docs/papa/EVALUATION.md) · [Where the assets came from](docs/papa/ASSETS.md)

On a gamepad, use the sticks to walk and look, A to interact and Start to pause.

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

## Add Papa to an iPhone Home Screen

1. Open [Papa](https://ocarina-engine.vercel.app/) in Safari.
2. Tap **Share → Add to Home Screen**. If **Open as Web App** appears, leave it on. Tap **Add**.
3. Launch **Papa** from the new icon, turn the phone sideways and tap **Begin**. For later sessions, use **Menu → Save and close**, then **Continue** from that same icon.

Install before starting a long journey. Safari tabs, Home Screen apps and different site addresses can have separate saves. You need an internet connection to load the game.

## Run it

Use Node 24 to match the release checks.

```sh
npm ci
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
npm test              # includes three campaign routes and cold checkpoint reloads
npm run build && npm run test:browser   # production build, inputs, replay and artwork
npm run measure       # prints how far the hero runs, rolls, jumps and turns
npm run typecheck
```

Install Chromium once with `npx playwright install chromium`. See the [release checks](docs/papa/RELEASE.md) for individual suites, evidence and limits.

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
