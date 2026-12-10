# Insulation Pro

Field utility for Heat & Frost Insulation mechanics: sheet-metal fitting layout drafting (SMACNA/MICA/Dickason), pipe jacketing take-offs, project BOM management, and AI engineering tools.

## Live App & Stack

- **Frontend:** React 19 + TypeScript + Vite 6 + compiled Tailwind CSS on GitHub Pages (`https://distantvision85-svg.github.io/insulation-pro-web/`)
- **Offline Support:** Lightweight service worker (`public/sw.js`)
- **AI Backend Proxy:** Shared Cloud Run endpoint (`https://gun-smith-studio-659234514529.us-west1.run.app/api/ai/generate`), authenticated via Basic Auth configured in **Station Config**

## Local Development

```bash
npm install
npx tsc --noEmit
npm run dev
```

## Production Build

```bash
npx tsc --noEmit && npm run build
```
