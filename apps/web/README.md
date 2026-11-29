# MemoryCue web

Next.js app with four surfaces on one cream-and-sage skin: the product page with the glasses concept you can take apart, the wearer app, the caregiver portal, and a first-person 3D experience.

<p align="center"><img src="../../docs/images/site-hero.webp" alt="Product page: Memory, in plain sight" width="900"></p>

| Route | Who | What |
|---|---|---|
| `/` | everyone | product and research overview; scroll takes the glasses apart (Three.js); phone showcase; research numbers |
| `/app` | the wearer | ask by text or voice, grounded answer with its sources, spoken reply, camera capture and review, rewind |
| `/caregiver` | the caregiver | profiles, people and face enrolment, important objects and QR labels, schedule, notes, module switches, corrections |
| `/experience` | everyone | a scripted morning seen through the glasses, answering the demo questions live from the API |
| `/demo` | developers | reset and seed data, inspect raw responses |

<p align="center">
  <img src="../../docs/images/site-wearer.webp" alt="Wearer app" width="440">
  <img src="../../docs/images/site-caregiver.webp" alt="Caregiver portal" width="440">
</p>

## Run it

```bash
cd apps/web
npm install
npm run dev            # http://localhost:3000, expects the API on http://localhost:8000
```

`NEXT_PUBLIC_API_URL` points the browser at another API origin (set `ALLOWED_ORIGINS` on the API side). Fonts are Instrument Serif, Inter and Quicksand via `next/font`; images are served unoptimized so the single-project Vercel deployment can host them (see [docs/DEPLOY.md](../../docs/DEPLOY.md)).

## Where things live

| File | Role |
|---|---|
| `app/page.tsx` · `GlassesShowcase.tsx` · `glassesScene.ts` · `glassesInternals.ts` · `PhoneShowcase.tsx` | product page, 3D glasses and teardown, phone section |
| `app/WearerApp.tsx` · `MemoryHud.tsx` · `GlassesSimulator.tsx` · `RewindPanel.tsx` · `camera.ts` · `capture.ts` · `voice.ts` | wearer app |
| `app/caregiver/` | caregiver portal |
| `app/experience/` | first-person experience |
| `app/SiteNav.tsx` · `HomeNav.tsx` · `globals.css` | shared navigation and skin |

## Checks

```bash
npx tsc --noEmit && npm run build
npx playwright test          # 60 browser tests; starts its own web server on :3100 against a seeded API
```

The suite covers capture → observation → save, caregiver corrections and permissions, the experience script, voice input states, rewind, QR labels, reliability of cues and profile switching, and that the homepage reads without WebGL and on a phone.
