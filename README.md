# Habana's portfolio

Interactive portfolio of Cristian Rivero Llácer (Habana), Unity and C# game developer.

[![Home page of the portfolio, with a cat in a black hoodie and cap](docs/preview.jpg)](https://elhabana.github.io/)

**[Visit the website](https://elhabana.github.io/)** (in Spanish)

## What it does

- **Interactive cat:** it has depth, light that follows the cursor, and a chat where you can say hello.
- **Projects:** games, 3D and web work, with links to the videos and the code.
- **Commissions:** a form to ask for a project.
- **Effects switch:** animations can be turned off, and the page still works without 3D.

## How it is made

Plain HTML, CSS and JavaScript, with no framework or build step. The 3D scene uses [Three.js](https://threejs.org). It is published with GitHub Pages.

| File | Role |
|---|---|
| [`index.html`](index.html) | Page structure and text |
| [`css/styles.css`](css/styles.css) | Styles and animations |
| [`js/main.js`](js/main.js) | Navigation, projects, chat and form |
| [`js/hero-3d.js`](js/hero-3d.js) | 3D scene on the home page |
| [`trabajos.json`](trabajos.json) | List of projects |

## Run it locally

Clone the repository, open a terminal in its folder and start a local server:

```
python -m http.server 8000
```

Then open `http://localhost:8000`.
