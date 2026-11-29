# MemoryCue mobile (Expo)

The phone app for the wearer. It talks to the same FastAPI backend as the web app and uses the phone where the browser cannot: camera, GPS, motion sensors, speech, notifications and the dialler.

## Run it

```bash
cd apps/mobile
npm install
EXPO_PUBLIC_API_URL=http://<your-laptop-ip>:8000 npx expo start
```

Scan the QR code with **Expo Go** on your iPhone (same Wi-Fi as the laptop), press `w` for the browser, or `a` for an Android emulator. Without `EXPO_PUBLIC_API_URL` the app uses the laptop that serves the bundle on port 8000. The API must allow the app's origin for the web build (`ALLOWED_ORIGINS`).

## Tabs

| Tab | Module | What it does |
|---|---|---|
| Ask | — | Typed question → grounded answer, spoken aloud, with evidence lines |
| See | recognition, zoom | Who is this? (one photo to `/api/face/recognize`), What is this? (QR label → `/api/objects/scan`), zoom 1–4× |
| Today | reminders | Polls `/api/cues`; a due reminder vibrates, speaks and posts a notification |
| Call | calls | Caregiver-entered numbers from `/api/contacts`, one tap opens the dialler |
| Safe | tracker, motion, vitals | GPS distance from a safe place kept on the phone; rule-based activity from the accelerometer; a clearly labelled simulated vitals card |
| Me | — | Demo profile, language, and the module switches set by the caregiver |

Tabs for switched-off modules are hidden. Nothing here is medical monitoring, fall detection, or an emergency service.
