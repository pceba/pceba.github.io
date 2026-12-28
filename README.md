# pceba.github.io

Personal website and interactive 3D portfolio of **Pablo Ceballos Arenas** — The Locker Room:

**https://pceba.github.io/**

Built with plain HTML, CSS, and vanilla ES modules (plus Three.js for the 3D room). No build step, no framework, no runtime tooling.

## Structure

```text
pceba.github.io/
├── index.html          # Page shell: canvas stage, locker UI, panel container
├── src/
│   ├── main.js         # Entry point: boots the room and wires lockers to the panel/links
│   ├── lockerRoom.js   # Three.js scene: room, lockers, camera and interactions
│   ├── textures.js     # Procedural canvas textures for the 3D environment
│   ├── panel.js        # Overlay panel for Projects and My Story, plus photo lightbox
│   ├── data.js         # All editable content: projects, story, contact, photo lists
│   └── styles.css      # Layout, panel, lightbox and responsive styles
└── assets/
    ├── photos/         # Swap-in gallery photos (hanging polaroids + framed photos)
    ├── img/            # Campus, club and portrait photography
    └── logos/          # Company and university logos
```

## Swapping the photos

The photos in the room are driven entirely by `src/data.js`:

1. Drop your images into `assets/photos/` (portrait or square-ish crops around 4:5 work best; `.jpg` or `.webp`, reasonably compressed).
2. Open `src/data.js` and update `HANGING_PHOTOS` (the polaroids hanging from the upper garland) and, optionally, `FRAMED_PHOTOS` (the framed photos on the right wall).
3. Each entry looks like this:

   ```js
   { src: 'assets/photos/madrid.jpg', fallbackKind: 'madrid', caption: "Madrid '22" },
   ```

   - `src` — path to your image, relative to the site root.
   - `caption` — short label shown for the photo.
   - `fallbackKind` — placeholder style used if the image fails to load (`madrid`, `court`, `koln`, `arena`, `singapore`, `team`, …).

Keep **5–8 hanging photos** so the garland stays balanced. Project and education photos shown inside the panel come from `PROJECTS_DATA` and `STORY_DATA` in the same file.

## Run locally

ES modules need a local HTTP server (opening `index.html` directly via `file://` will not work):

```bash
python -m http.server 8080
# or
npx serve .
```

Then open http://localhost:8080.

## Deployment

Push to `main`. GitHub Pages rebuilds and deploys automatically.
