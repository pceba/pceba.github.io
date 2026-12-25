# pceba.github.io

Personal website and interactive portfolio of **Pablo Ceballos Arenas**.

- **Main site:** https://pceba.github.io
- **Interactive portfolio preview:** https://pceba.github.io/portfolio/

Built with plain HTML, CSS, and vanilla JavaScript — no build step, no frameworks, zero runtime dependencies.

## Structure

```text
pceba.github.io/
├── index.html          # Main personal site
├── styles.css          # Palette, typography, responsive layout
├── main.js             # Neural network canvas animation, active nav, lightbox
├── portfolio/          # Interactive portfolio & 2022–2027 timeline preview
│   ├── index.html
│   ├── styles.css
│   └── script.js
└── assets/
    ├── img/            # Optimised photography (portrait, club, campuses)
    └── logos/          # Company and university logos
```

## Run locally

```bash
python -m http.server 8080
```

Then open http://localhost:8080 (or http://localhost:8080/portfolio/).

## Deployment

Push to `main`. GitHub Pages rebuilds and deploys automatically.