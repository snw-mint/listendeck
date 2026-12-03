# Contributing to listendeck.

Thanks for taking the time to contribute to **listendeck**. Whether you are fixing a small bug, polishing styles, or building a brand new music utility, your help is very welcome.

Before diving into code, please take a quick look at the guidelines below so everything stays consistent across the project.

## Core Principles

Everything in listendeck follows a few simple ideas:

- **100% client-side:** All tools run directly in the browser as a static web app. No backend servers, databases, or user logins.
- **Public APIs only:** Tools rely on open, no-auth APIs (such as ListenBrainz, LRCLIB, Deezer, and Cover Art Archive). Always respect rate limits and cache repeat requests locally when it makes sense.
- **Minimalist by design:** Keep interfaces clean, fast, and focused on doing one thing well.
- **Vanilla stack:** The project uses plain HTML, CSS, and ES Modules bundled with Vite. Avoid adding heavy dependencies or frameworks unless there is a strong reason.

## Ways to Contribute

You do not have to write code to help out:

- Found something broken? [Report a bug](https://github.com/snw-mint/listendeck/issues/new?template=bug.yml)
- Want to improve an existing utility? [Request a feature](https://github.com/snw-mint/listendeck/issues/new?template=feature.yml)
- Have an idea for a new utility? [Propose a new tool](https://github.com/snw-mint/listendeck/issues/new?template=new-tool.yml)

If you plan to build a new tool or make a large change, please open an issue first so we can discuss the idea and make sure it fits the suite before you spend time coding.

## Local Setup

1. Fork the repository and clone it locally.
2. Install dependencies:

```bash
npm install
```

3. Start the local development server (Vite runs on `http://localhost:5173` with the `/api/deezer` proxy configured):

```bash
npm run dev
```

4. Before opening a pull request, make sure the production build completes without errors:

```bash
npm run build
npm run preview
```

## Creating a New Tool

When adding a new utility to the suite, please follow the established pattern:

- **Choose a short, memorable name:** Pick a single, simple word that is easy to remember and fits naturally alongside existing tools (like `charts`, `match`, `lyrics`, `cards`, or `wrapped`).
- **Follow the same folder structure:** Place each tool in its own top-level folder using the same file layout:

```text
<tool>/
├── index.html
├── result.html      (when the tool has a dedicated results/preview page)
├── <tool>.css
└── <tool>.js
```

- **Keep `index.html` standardized:** Every tool's entry page should mirror the structure of the existing `index.html` pages, including the shared header, navigation links, footer, favicons, theme-color tags, and Open Graph metadata.
- **Register entry points in Vite:** Add any new HTML pages to `build.rollupOptions.input` in `vite.config.js` so they are included in the production build.
- **Update navigation and home page:** Add the new tool to the navigation bar across pages and list it on the home page when appropriate.

## Using `shared/` Resources

Consistency is what makes listendeck feel like a single cohesive suite. Always lean on the global files inside `shared/` instead of recreating styles or utilities from scratch:

- **`shared/global.css`:** Reuse the global CSS variables (`--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-border`, `--radius`, etc.), typography, spacing, header, and footer rules. Do not hardcode colors that break light or dark mode.
- **Shared scripts:** Reuse existing modules in `shared/` whenever possible, such as `header.js` (navigation and theme toggle), `api.js`, `storage.js` (local caching), `select.js`, `icons.js`, `export.js`, and `export-bg.js`.

## UI and Quality Checklist

Before submitting your changes, please check a few quick things:

- **Light and dark themes:** Test your changes in both themes to make sure contrast, borders, and surfaces look right.
- **Mobile responsiveness:** Verify layouts on narrow screens as well as desktop viewports.
- **Accessibility:** Use semantic HTML, proper button labels (`aria-label`), and keyboard-friendly controls.
- **Clean code:** Match the style and naming conventions of the surrounding files, and keep changes focused on your task.

## Submitting a Pull Request

1. Create a new branch from `main` with a descriptive name (for example, `fix/lyrics-export` or `feat/new-tool`).
2. Keep each pull request focused on a single fix, improvement, or feature.
3. Run `npm run build` locally to confirm everything bundles cleanly.
4. Write a short, clear description explaining what changed and why. If your PR includes visual or UI changes, screenshots (ideally in both light and dark mode) are always appreciated.

## License

By contributing to listendeck, you agree that your contributions will be licensed under the [GNU General Public License v3.0](LICENSE).
