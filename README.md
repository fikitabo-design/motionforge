# MotionForge

MotionForge is a local-first web studio that transforms scripts or topics into ready-to-share video carousels. It runs directly in your browser and can seamlessly generate carousels even when Ollama is unavailable.

## Key Features

- **Smart Motion Generator** for creating 3–12 slides in `9:16` or `16:9` aspect ratios.
- **5 Dynamic Layout Variants**: `classic`, `split_card`, `minimal_quote`, `stat_focus`, and `checklist`.
- **19 Contextual Icons** rendered via Canvas 2D tailored for education, business, and creative topics.
- **Offline Mode Fallback** that instantly splits and builds your carousel inside the browser if the API or Ollama is unavailable.
- **Quick Slide Editor** to modify text, badges, keywords, branding, mascot, colors, and audio in real time—with **Layout Variant** and **Contextual Icon** controls dynamically scoped to `POINT` slides for a cleaner workflow.
- **Custom Text Color & Auto-Contrast** allowing manual text color overrides (`color picker` or dark/light presets) plus automatic luminance-based contrast adjustment so text stays legible on both light and dark backgrounds.
- **Real-time Animation Preview** with playback controls, timeline scrubbing, mute toggle, and mood selection.
- **MP4 ZIP Export** bundling rendered videos with an optional silent version and export cancellation.
- **Local Draft Storage** via `localStorage`, with uploaded image assets automatically compressed up to `512 × 512`.

## Prerequisites

- Node.js `^22.12.0`, `^24.0.0`, or `>=26.0.0`
- npm
- A modern browser with WebCodecs/H.264 support for MP4 export (latest stable Chrome or Edge is recommended).
- Ollama is **optional**. Without Ollama, MotionForge automatically uses Offline Mode.

## Installation

1. Navigate to the project folder:

```powershell
cd D:\motionforge
```

2. Install dependencies:

```powershell
npm install
```

3. Create a local environment file from the example:

```powershell
Copy-Item .env.example .env
```

4. Start the development server:

```powershell
npm run dev
```

5. Open `http://localhost:5173`. The Express API proxy runs on `http://localhost:3001`.

### Optional Ollama Configuration

If you want to use Ollama for local AI generation, make sure Ollama is running and your chosen model is installed:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3.5:4b
PORT=3001
```

Replace `OLLAMA_MODEL` with the exact model name installed on your machine (for example, `qwen2.5-coder:3b`). If Ollama is unreachable, the app automatically falls back to Offline Mode without requiring config changes.

## Production Build

```powershell
npm run build
```

The production build output will be generated inside the `dist/` folder.

## Development Commands

```powershell
npm run dev
npm run lint
npm test
npm run build
```

## Troubleshooting

### Port 3001 or 5173 is already in use

Stop the process using that port, or update `PORT` inside `.env`. If you change `PORT`, be sure to update the proxy target in `vite.config.ts` accordingly.

### Ollama is slow or unresponsive

- Confirm that Ollama is running and the model listed in `OLLAMA_MODEL` is installed.
- Double-check `OLLAMA_BASE_URL` in `.env`.
- CPU-based inference can take longer. MotionForge will automatically continue via Offline Mode if the request times out or fails.

### MP4 export fails

- Use the latest stable version of Chrome or Edge.
- Ensure your browser supports WebCodecs and the H.264 encoder.
- Keep the browser tab open while rendering is in progress.

## Limitations

- MP4 export requires browser support for WebCodecs/H.264.
- Exported audio is generated synthetically without external audio assets.
- Drafts are stored locally in the browser and are not synced to the cloud.
- Offline Mode generates carousels directly in the browser without requiring Ollama or external APIs.
