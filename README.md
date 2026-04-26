# Top or Flop

A local-first customizable tier-list app for ranking anything from `Hot` to `Flop`.

The app uses a fixed five-tier layout inspired by Chinese internet slang:

- `夯`
- `顶级`
- `人上人`
- `NPC`
- `拉`

Users can add text items, image items, or image + text items, drag them into tiers, and export a clean PNG for sharing.

## Features

- Custom board title
- Fixed five-tier ranking board
- Candidate pool for unranked items
- Drag and drop between the pool and tiers
- Drag and drop sorting within each tier
- Text-only, image-only, and image + text item cards
- Local autosave with `localStorage`
- Clean PNG export without editor controls or empty-state hints
- Defensive loading for corrupted or old saved data
- Responsive desktop and mobile layout

## Tech Stack

- React 19
- Vite
- TypeScript
- dnd-kit
- html-to-image
- Vitest + Testing Library

## Getting Started

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Vite will print the local URL, usually:

```text
http://localhost:5173/
```

If that port is already in use, Vite will choose the next available port.

## Scripts

```bash
npm run dev
```

Start the local development server.

```bash
npm test
```

Run the test suite once.

```bash
npm run test:watch
```

Run tests in watch mode.

```bash
npm run build
```

Type-check and build the production bundle.

## Data and Privacy

All board data is stored in the browser using `localStorage`.

Images are stored as local data URLs in the same browser storage. They are not uploaded to any server.

Because the app stores images locally, very large images can hit browser storage limits. If that happens, the app shows a warning and continues running.

## Export Behavior

PNG export includes:

- Board title
- The five ranking tiers
- Ranked item cards

PNG export excludes:

- Editor toolbar
- Add-item form
- Candidate pool
- Delete buttons
- Empty dropzone hints

## Current Scope

This first version is intentionally local and lightweight.

It does not include:

- Accounts
- Cloud sync
- Online sharing links
- Multiplayer voting
- Editable tier labels
- Custom tier colors

## Chinese README

See [README.zh-CN.md](./README.zh-CN.md).
