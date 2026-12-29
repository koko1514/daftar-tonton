# Daftar Tonton

<p align="center">
  <img src=".github/banner.svg" alt="Daftar Tonton. Remembers where you stopped watching." width="100%">
</p>

<p align="center">
  <a href="https://github.com/koko1514/daftar-tonton/releases/latest"><img src=".github/download.svg" alt="Download for Windows" height="42"></a>
</p>

**English** · [Bahasa Indonesia](README.id.md)

A Windows desktop app for tracking the movies and series you are watching, want to watch, and have finished. Covers and episode counts come from [TMDB](https://www.themoviedb.org/). "Daftar Tonton" is Indonesian for "watch list", and the app's interface is in Indonesian.

![The "currently watching" list, showing covers, episode progress, and a note on the hovered title](docs/images/sedang-ditonton.png)

<sub>All titles and covers in these screenshots are fictional.</sub>

## Why it exists

I often stop in the middle of an episode, follow several series at once, and forget where I was. I wanted one place on my own computer that remembers it for me.

## Features

- **Add by title.** Search TMDB and the cover, year, and country of origin are filled in. Titles can also be added by hand with your own cover.
- **Real episode counts.** "+ Episode" stops at the last episode of a season, then offers the next season.
- **Stopping point.** Mark the minute you stopped at, such as 15:20, and keep a note that appears when you hover over the cover.
- **Starred priorities.** Starred titles stay at the top of the Watchlist.
- **Sort and group.** Sort by title, release year, or last change. Group by country of origin or by type.
- **Works offline.** The list and saved covers stay available without internet.
- **Your data, your folder.** Everything is stored locally, in a folder you choose.
- **Automatic backups.** Once you pick a backup folder, the app saves a full copy there every week and keeps the latest four.

| Watchlist with starred titles | Grouped by country of origin | Adding a title |
|---|---|---|
| ![Watchlist with two starred titles first](docs/images/watchlist.png) | ![Watchlist filtered to Korean titles, light theme](docs/images/kelompok.png) | ![Search results with covers](docs/images/tambah-judul.png) |

## Install

1. Download the latest `Daftar-Tonton-Setup` file from [Releases](../../releases/latest) and run it.
2. Windows may show "Windows protected your PC" because the installer is not code-signed. Choose **More info**, then **Run anyway**.
3. On first launch, choose a folder for your list.
4. To search for titles, create a free TMDB API key and paste it in **Pengaturan** (Settings). Without a key you can still add titles by hand.

## Built with

<p>
  <img src=".github/tools/electron.svg" alt="Electron" height="36">
  <img src=".github/tools/react.svg" alt="React" height="36">
  <img src=".github/tools/typescript.svg" alt="TypeScript" height="36">
  <img src=".github/tools/vite.svg" alt="Vite" height="36">
  <img src=".github/tools/sqlite.svg" alt="SQLite" height="36">
  <img src=".github/tools/playwright.svg" alt="Playwright" height="36">
</p>

| Part | Technology |
|---|---|
| Desktop shell | Electron |
| Interface | React, TypeScript, Vite |
| Storage | SQLite, through Node's built-in `node:sqlite` |
| Tests | Vitest for units, Playwright for the whole app |
| Installer | electron-builder (NSIS) |

Some decisions worth a look:

- The interface runs sandboxed, without access to Node. It reaches files and the network only through a small, validated API.
- The TMDB key is encrypted with the Windows account and is never stored in the data folder.
- TMDB data is refreshed in the background and is not kept longer than the six months TMDB allows.
- End-to-end tests run the real app against a fake TMDB server, so they need no key or internet.

The reasoning behind the technology choices is in [ADR-001](docs/ADR-001-aplikasi-pencatat-film.md) (in Indonesian).

## Develop

Requires Windows and Node.js 22.13 or newer.

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies |
| `npm run dev` | Runs the app with live reload |
| `npm test` | Runs the unit tests |
| `npm run build && node tests/e2e.mjs` | Tests the whole app against a fake TMDB |
| `npm run build && npm run screenshots` | Regenerates the screenshots above (needs Microsoft Edge) |
| `npm run dist` | Builds the installer into `dist/` |

## How it was made

I defined the problem, chose the features and technology, and refined the app through daily use. The code was written with Claude, an AI assistant, under my direction.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## Roadmap

- Update the list from a phone. The plan is in [ADR-002](docs/ADR-002-sinkronisasi-laptop-dan-hp.md) (in Indonesian).

## Credits and license

This product uses the TMDB API but is not endorsed or certified by TMDB.

The code is released under the [MIT License](LICENSE). The TMDB logo belongs to TMDB and is not covered by that license.
