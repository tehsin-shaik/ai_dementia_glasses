# MemoryCue phone app (Expo)

The wearer's phone app. Same API, same identity header and same cream-and-sage look as the website; it uses the phone where the browser cannot: speech, camera, GPS, motion sensors, notifications and the dialler.

<p align="center">
  <img src="../../docs/images/app-home.webp" alt="Home: ask box with a grounded answer, today's hints, weekly highlights" width="230">
  <img src="../../docs/images/app-reminders.webp" alt="Reminders: a plan of the home with the latest saved moment per room, timely hints" width="230">
  <img src="../../docs/images/app-memories.webp" alt="Memories: recent saved moments and people" width="230">
  <img src="../../docs/images/app-person.webp" alt="Person page: things to remember and a call button" width="230">
</p>

## Run it

```bash
cd apps/mobile
npm install
EXPO_PUBLIC_API_URL=http://<your-laptop-ip>:8000 npx expo start
```

Scan the QR code with **Expo Go** on your iPhone (same Wi-Fi as the laptop), press `w` for the browser, or `a` for an Android emulator. Without `EXPO_PUBLIC_API_URL` the app uses the laptop that serves the bundle on port 8000. The API must allow the app's origin for the web build (`ALLOWED_ORIGINS`).

## Screens

| Screen | Module | What it does |
|---|---|---|
| Home | — | Ask box (typed question → grounded answer with evidence lines, spoken aloud), today's hints with passed ones struck through, weekly highlights from `/api/memories`, a month calendar with planned days marked, quick actions |
| Reminders | reminders | A plan of the home with the latest saved moment per room; timely hints from `/api/schedule` with All / Coming up / Done filters; a due cue from `/api/cues` vibrates, speaks and posts a notification |
| Memories | — | Recent saved moments (tap to read or hear one), people the caregiver listed grouped as family and friends, a person page with things to remember and a call button, Add Memory (photo + title + place → `/api/memories`) |
| Settings | — | Page from the gear: demo profile, language, emergency contact, the caregiver's module switches |
| See, Call, Safe | recognition, calls, tracker / motion / vitals | Reached from Home's quick actions: camera (Who is this?, What is this?), one-tap dialling, GPS distance from a safe place, the on-device activity model, a clearly labelled simulated vitals card |

Quick actions for switched-off modules are hidden. Nothing here is medical monitoring, fall detection, or an emergency service.

## What runs on the phone

- **Motion model** (`src/lib/motionModel.ts` + `.json`): the logistic regression from [`research/motion`](../../research/motion/README.md), 35 features over 2.56 s accelerometer windows, four classes (still, walking, stairs, vigorous). It names the movement on the Safe screen; a separate threshold notes a sharp jolt. Numbers in [docs/EVALUATION.md](../../docs/EVALUATION.md).
- **Speech**: `expo-speech` reads every answer aloud in the chosen language.
- Everything else is a read of the API; the only write is a memory the wearer adds with a photo.

## Where things live

| Path | Role |
|---|---|
| `src/app/(tabs)/index.tsx` · `reminders.tsx` · `memories.tsx` | the three tabs |
| `src/app/person/[id].tsx` · `src/app/settings.tsx` | person page, settings |
| `src/app/(tabs)/see.tsx` · `call.tsx` · `safe.tsx` | hidden routes behind the quick actions |
| `src/components/` | Screen, Header, Sheet, Calendar, HintRow, MemoryTile, Avatar |
| `src/lib/theme.ts` · `fonts.ts` | the website's palette and type (Instrument Serif + Inter) |
| `src/lib/api.ts` · `session.tsx` | API helpers, profile / language / module state |

```bash
npx tsc --noEmit && npx expo lint
```
