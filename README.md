# MotionForge — AI Carousel Studio

MotionForge is a web-based studio for turning scripts or topics into educational carousels. It provides slide editing, animated previews, brand customization, offline generation, and MP4 export.

## Features

- Generate 3–12 slides in a `9:16` or `16:9` aspect ratio.
- Create content through a local Ollama model or the built-in mock provider.
- Edit headlines, body text, badges, and keywords from the Quick Editor.
- Preview slides with playback, pause, mute, and timeline controls.
- Customize logos, mascots, colors, typography, and synthetic audio.
- Add or remove slides and restore the starter draft.
- Export slides as MP4 files bundled in a ZIP archive.
- Optionally include a silent MP4 version.
- Cancel exports while frames are being encoded.
- Generate and edit drafts without a server connection.
- Install the app as a PWA for offline use.

Drafts, brand kits, character settings, and recent preferences are stored in browser `localStorage`. Uploaded logos and mascots are resized to a maximum of `512 × 512` pixels before they are saved.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0`
- npm
- A modern browser with WebCodecs and H.264 encoder support

Chrome or Edge with a recent stable release is recommended for MP4 export.

## Getting Started

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`. The Express API runs on `http://localhost:3001`.

Configure Ollama in `.env`:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5-coder:3b
PORT=3001
```

If Ollama or the API is unavailable, MotionForge falls back to local generation in the browser.

## Development Commands

```powershell
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

## Project Structure

- `src/App.tsx` — studio UI and application state.
- `src/schema/carousel.ts` — Zod schemas for carousel projects.
- `src/engine/renderer.ts` — Canvas 2D slide rendering.
- `src/engine/audioSynth.ts` — synthetic audio generation.
- `src/engine/exporter.ts` — WebCodecs encoding and ZIP packaging.
- `src/engine/localSplitter.ts` — offline script splitting.
- `server/index.ts` — Express API and request validation.
- `server/providers/carousel.ts` — Ollama generation and mock fallback.

## Limitations

- MP4 export requires WebCodecs and H.264 support.
- Exported audio is synthesized and does not use external audio assets.
- Draft data remains local to the browser and is not synchronized to the cloud.
- Export cancellation works while encoding frames, but the final ZIP compression cannot be cancelled after encoding completes.
- The PWA caches app assets after the first visit. Offline generation uses the local splitter and does not require the API.
