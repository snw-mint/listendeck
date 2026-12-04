<p align="center">
  <img src="logo.svg" width="100" alt="listendeck Logo" />
</p>

<h1 align="center">listendeck.</h1>

<p align="center">
  <strong>Minimalist, client-side music utilities for your listening history.</strong>
</p>

<p align="center">
  <a href="https://listendeck.vercel.app"><img src="https://img.shields.io/badge/live-listendeck.vercel.app-6366f1?style=flat" alt="Live App" /></a>
  <a href="https://github.com/snw-mint/listendeck/activity"><img src="https://img.shields.io/github/last-commit/snw-mint/listendeck?style=flat&color=6366f1" alt="Last Commit" /></a>
  <a href="https://github.com/snw-mint/listendeck/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-6366f1?style=flat" alt="License" /></a>
  <img src="https://img.shields.io/badge/maintained-yes-22c55e?style=flat" alt="Maintained" />
</p>

## Utilities

| # | Tool | Description | Data Source |
| :-: | :--- | :--- | :--- |
| 01 | **[Wrapped](https://listendeck.vercel.app/wrapped/)** | Year-in-music recap with top artists, tracks, albums, genres, listening club, obsession streak, and `9:16` Story cards. | ListenBrainz |
| 02 | **[Charts](https://listendeck.vercel.app/charts/)** | Weekly and monthly top artists, tracks, and albums with real listening minutes, obsession peaks, and `1080×1920` Story recaps. | ListenBrainz |
| 03 | **[Match](https://listendeck.vercel.app/match/)** | Compare music taste, shared artists, and compatibility score between two profiles. | ListenBrainz |
| 04 | **[Lyrics](https://listendeck.vercel.app/lyrics/)** | Search tracks, select verses, translate inline, and export custom lyric cards in `1:1` or Story formats. | LRCLIB |
| 05 | **[Cards](https://listendeck.vercel.app/cards/)** | Generate minimal track and album cover cards with automatic artwork color extraction and static or animated Story exports. | Deezer |

## Architecture & Privacy

- **100% Client-Side:** Runs entirely in the browser as a static web application with no backend server, database, or user login required.
- **Local Caching:** Uses `localStorage` and `sessionStorage` strictly to speed up repeat lookups and respect public API rate limits.
- **Open Data:** Powered by [ListenBrainz](https://listenbrainz.org), [LRCLIB](https://lrclib.net), [Deezer](https://developers.deezer.com), and [Cover Art Archive](https://coverartarchive.org).
- **Lightweight Stack:** Built with plain HTML, CSS, and ES Modules bundled by [Vite](https://vite.dev), supporting both light and dark themes.

## Running Locally

Requires [Node.js](https://nodejs.org) (v18+ recommended).

```bash
git clone https://github.com/snw-mint/listendeck.git
cd listendeck
npm install
npm run dev
```

The development server starts at `http://localhost:5173` with the `/api/deezer` proxy preconfigured.

To test a production build locally:

```bash
npm run build
npm run preview
```

## Project Structure

```text
listendeck/
├── wrapped/        # 01 · Year-in-music recap
├── charts/         # 02 · Weekly & monthly charts
├── match/          # 03 · Taste compatibility match
├── lyrics/         # 04 · Lyric cards & inline translation
├── cards/          # 05 · Track & album cover cards
├── shared/         # Global CSS tokens, header, API helpers, storage & exporters
├── credits/        # Credits page
├── index.html      # Home directory
└── vite.config.js  # Multi-page Vite build & proxy config
```

## Contributing & Feedback

Contributions are welcome! Check out the [Contributing Guide](CONTRIBUTING.md) before opening a pull request.

- Found an issue? [Report a bug](https://github.com/snw-mint/listendeck/issues/new?template=bug.yml)
- Want to improve an existing tool? [Request a feature](https://github.com/snw-mint/listendeck/issues/new?template=feature.yml)
- Have an idea for a standalone utility? [Propose a new tool](https://github.com/snw-mint/listendeck/issues/new?template=new-tool.yml)

## License

Released under the [GNU General Public License v3.0](LICENSE) by **Snow Mint**.
