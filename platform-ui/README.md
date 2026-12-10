# Event Stage Studio & Digital Showroom (`platform-ui`)

Production-ready **Vite + React 18 + TypeScript + Tailwind CSS + Three.js** frontend configured for zero-config deployment on **Vercel**.

---

## Deploy to Vercel

### Option A — Deploy via Vercel CLI (Fastest, straight from this folder)
```bash
cd platform-ui
npx vercel --prod
```
*(Follow the prompt to log in and confirm defaults — `vercel.json` automatically sets the Vite framework, `npm run build`, `dist/` output, SPA `/studio` rewrites, and immutable asset caching.)*

### Option B — Deploy via GitHub / GitLab / Bitbucket
1. **If you push ONLY this `platform-ui` folder as its own repository:**
   - Import the repo at [vercel.com/new](https://vercel.com/new) and click **Deploy** (zero settings needed).
2. **If you push the parent `proposals` workspace repository:**
   - Import the repo on Vercel, click **Edit** next to **Root Directory**, select **`platform-ui`**, and click **Deploy**.

---

## Local Development

```bash
cd platform-ui
npm install
npm run dev
```

### Production Build Preview
```bash
npm run build
npm run preview
```
