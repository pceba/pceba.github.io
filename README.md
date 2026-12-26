# pceba.github.io

Personal website and interactive portfolio of **Pablo Ceballos Arenas**.

- **Site:** https://pceba.github.io
- **Legacy `/portfolio/` route:** redirects to https://pceba.github.io/

Built with plain HTML, CSS, and vanilla JavaScript — no build step, no frameworks, zero runtime dependencies.

## Structure

```text
pceba.github.io/
├── index.html          # Main site (3D globe, interactive timeline, projects, experience)
├── styles.css          # Palette, typography, responsive layout
├── script.js           # 3D globe canvas, timeline playback, accordions, theme toggle
├── portfolio/
│   └── index.html      # Redirect to root site
└── assets/
    ├── img/            # Optimised photography (portrait, club, campuses)
    └── logos/          # Product, company, and university logos
```

## Run locally

```bash
python -m http.server 8080
```

Then open http://localhost:8080.

## Deployment

Push to `main`. GitHub Pages rebuilds and deploys automatically.