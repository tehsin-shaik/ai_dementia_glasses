# MemoryCue mobile (Expo)

The phone app for the wearer. It talks to the same FastAPI backend as the web app and uses the phone where the browser cannot: camera, GPS, motion sensors, speech, notifications and the dialler.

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
| See, Call, Safe | recognition, calls, tracker/motion/vitals | Reached from Home's quick actions: camera (Who is this?, What is this?), one-tap dialling, GPS distance from a safe place, the on-device activity model, a clearly labelled simulated vitals card |

Quick actions for switched-off modules are hidden. Nothing here is medical monitoring, fall detection, or an emergency service.
