# AGENTS.md

Instructions for AI coding agents working in the **listendeck** repository.

## Project Overview

- **Stack:** Vanilla HTML, CSS, and ES Modules bundled as a multi-page static app with Vite.
- **Architecture:** 100% client-side with no backend, database, or user authentication.
- **APIs:** Public, no-auth APIs only (ListenBrainz, LRCLIB, Deezer via `/api/deezer`, Cover Art Archive). Use `shared/storage.js` to cache repeat requests and respect rate limits.
- **Dependencies:** Do not introduce UI frameworks or unnecessary packages. Stick to native browser APIs and existing dependencies in `package.json`.

## Folder & File Structure

Each utility lives in its own top-level folder with a short, single-word name (`wrapped`, `charts`, `match`, `lyrics`, `cards`):

```text
<tool>/
├── index.html
├── result.html      (only when the tool has a dedicated results page)
├── <tool>.css       (tool-specific styles only)
└── <tool>.js
```

- **Avoid file sprawl:** Do not split small logic across multiple files. Keep a tool in a single `.js` file when the code is small, and keep a single `.css` file strictly for styles unique to that tool.
- **Standardized `index.html`:** Match existing tool entry pages for structure, header, navigation, footer, theme-color, favicons, and Open Graph metadata.
- **Vite entry points:** Every new HTML page must be registered in `build.rollupOptions.input` inside `vite.config.js`.

## Shared Styles & Utilities (`shared/`)

- **Global CSS:** Always use `shared/global.css` for colors, typography, spacing, border radius, scrollbars, header, footer, and light/dark theme tokens (`:root` and `[data-theme="dark"]`). Never duplicate global rules or hardcode colors that break dark mode.
- **Shared JS:** Reuse existing modules in `shared/` (`header.js`, `api.js`, `storage.js`, `select.js`, `icons.js`, `export.js`, `export-bg.js`) instead of reimplementing shared behavior.

## UI Icons

- Always use `@animateicons/vanilla` (from `node_modules/@animateicons`) for interface icons.
- Import icons from `@animateicons/vanilla/lucide`, register them in `shared/icons.js` with `defineIcons(...)`, and render them with `<animate-icons name="..." size="..."></animate-icons>`.
- Do not add raw inline SVGs for UI icons when an icon is available in `@animateicons/vanilla`.

## Code Style

- **No comments:** Do not write comments (`//`, `/* */`, or JSDoc) in code. Keep code clean and readable through clear, domain-specific naming.
- **No unnecessary JS:** Avoid redundant checks, over-engineered helpers, unused state, or JS workarounds for things CSS and native HTML already handle cleanly.
- **Scoped edits:** Keep changes strictly within the requested scope. Do not reformat or modify unrelated files.
- **UI consistency:** Preserve light/dark theme contrast, responsive mobile layouts, and accessible markup (`aria-label`, semantic elements).

## Commands

- `npm run dev` starts Vite on `http://localhost:5173` with the `/api/deezer` proxy.
- `npm run build` builds the multi-page bundle into `dist/`.
- `npm run preview` previews the production build locally.
