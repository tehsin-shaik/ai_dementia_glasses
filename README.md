<p align="center">
  <img src="docs/images/memorycue-ad.gif" alt="MemoryCue: a pair of smart glasses on a table; the lens lights up with the question “Where did I leave my keys?” and answers “Your keys are on the kitchen counter.”" width="960">
</p>

<p align="center"><img src="docs/images/memorycue-mark.svg" alt="MemoryCue mark" width="72"></p>

<h1 align="center">MemoryCue</h1>

<p align="center">
  <strong>Hands-free memory support for everyday independence, built to answer only from what it has actually seen.</strong><br>
  <a href="https://ai-dementia-glasses.vercel.app">Live demo</a> ·
  <a href="apps/mobile/README.md">Phone app</a> ·
  <a href="docs/MVP.md">What it does</a> ·
  <a href="docs/MEMORY_ARCHITECTURE.md">How memory is layered</a> ·
  <a href="docs/EVALUATION.md">Evaluation</a>
</p>

<p align="center">
  <img alt="FastAPI" src="https://img.shields.io/badge/API-FastAPI-0f766e">
  <img alt="Next.js" src="https://img.shields.io/badge/Web-Next.js-111827">
  <img alt="Expo" src="https://img.shields.io/badge/Phone-Expo%20%2F%20React%20Native-1e293b">
  <img alt="Languages" src="https://img.shields.io/badge/Languages-EN%20%C2%B7%20AR-334155">
  <img alt="Status" src="https://img.shields.io/badge/Status-research%20prototype-b45309">
</p>

<p align="center">
  <img src="docs/images/app-showcase.png" alt="Three phone screens of the MemoryCue app: Today’s plan, the home screen answering “Where are my keys?” from a saved moment, and the Safe screen with location, activity and a clearly labelled simulated vitals card." width="960">
</p>

> A research prototype exploring AI-assisted memory support for people experiencing memory loss and the caregivers who support them. No physical MemoryCue glasses exist yet; everything runs in a browser or on a phone against one API. The banner is a concept render; the phone screens are the real app.

**Live demo:** https://ai-dementia-glasses.vercel.app — open **Try MemoryCue** for the wearer view or `/caregiver` for the caregiver portal. No account or API key is needed.

In the current prototype, a person uploads an image or captures one with a browser camera, reviews or edits the details, and chooses what to save. MemoryCue can later retrieve short answers from those saved records and from caregiver-provided people and schedule information.

For example, a user could ask:

* **What was I doing?**
* **Where did I leave my keys?**
* **Who is Sarah?**
* **What am I doing today?**
* **What did I do today?**
* **What was I doing at 10 AM?**

Instead of relying on a general-purpose chatbot to guess, MemoryCue is designed to answer from information that was previously observed or explicitly added to the memory system.

## Explore MemoryCue

The prototype has five focused surfaces:

* [`/`](http://localhost:3000/) — the product and research overview;
* [`/app`](http://localhost:3000/app) — the wearer-facing browser camera simulator;
* [`/experience`](http://localhost:3000/experience) — a first-person 3D walk-through of what the glasses would show;
* [`/caregiver`](http://localhost:3000/caregiver) — setup for profiles linked to a simulated caregiver; and
* [`/demo`](http://localhost:3000/demo) — development tools for resetting sample data and inspecting responses.

The product page is the natural starting point. The wearer app brings the camera, optional AI suggestions, review-and-save flow, supported questions, and opt-in person checks together. The caregiver page stores linked-profile setup, while the demo workspace keeps profile switching and response diagnostics available for local development.


## Phone app

`apps/mobile` is an Expo app for the wearer (Ask, See, Today, Call, Safe, Me) that runs on an iPhone or Android phone through Expo Go against the same API; see `apps/mobile/README.md`. It is where the phone-only modules live: camera zoom and QR scanning, spoken answers, reminder notifications, dialling, GPS safe place, motion sensors, and the simulated vitals card.

## The Idea

Memory loss can make ordinary daily situations unexpectedly difficult.

Someone may forget:

* what they were doing a few minutes ago;
* where they placed an important object;
* who someone is;
* what they planned to do that day.

MemoryCue explores whether an AI system connected to smart glasses could provide a lightweight layer of memory support.

The concept is:

```text
Capture a useful moment
                ↓
Review or confirm the context
                ↓
Save a structured record
                ↓
Retrieve them when needed
                ↓
Provide a short spoken or visual reminder
```

## Current MVP

The first version is a software-only prototype.

No physical smart glasses are required.

The MVP focuses on these core experiences:

Questions are understood by a small learned intent classifier trained on paraphrases (English and Arabic) and evaluated against the original keyword rules in `docs/EVALUATION.md`; answers are still assembled only from stored records.

### 1. Recent activity recall

The user can ask:

> What was I doing?

The system recalls a recent saved activity.

### 2. Last-seen object recall

The user can ask:

> Where are my keys?

The system returns the most recent place the keys were observed.

### 3. People and relationship context

The user can ask:

> Who is Sarah?

The demo retrieves the stored profile record for that person. The caregiver-facing setup page can maintain the trusted person record used by this lookup.

### 4. Daily schedule support

The user can ask:

> What am I doing today?

The system returns a simple schedule of upcoming activities.

### 5. Approved known-person recognition

Caregivers can optionally enroll a face for an existing person in a patient profile. When the patient chooses **Who is this?** in the live camera simulator, MemoryCue compares that single frame only with that patient's caregiver-approved enrollments. Strong, unambiguous matches show the stored person name and relationship; weak or ambiguous matches return an unknown response. A successful explicit recognition records only the latest patient-scoped recognition event so the cue engine can optionally provide relationship context.

### 6. Proactive context cues

The prototype includes a small rule-based cue engine that can surface one useful reminder without waiting for a typed question. The wearer app polls the profile-scoped `/api/cues` endpoint every 45 seconds while **Optional cues** is turned on.

The cue engine currently considers only:

* same-day schedule items within a configurable lookahead window, defaulting to 30 minutes;
* a stored relationship after the wearer explicitly uses **Who is this?**; and
* an important object with a recent observation and an explicitly recorded leaving-related activity.

Recognition cues take priority over schedule cues, which take priority over object cues. Only one cue is shown at a time. A presented cue has a 20-minute cooldown by default, and the wearer can dismiss it or turn proactive cues off. Manual questions, camera capture, and explicit recognition continue to work independently.

These are conservative, explainable reminders based on stored patient context. MemoryCue does not continuously analyze video, scan faces in the background, infer emotion or confusion, or create medical or medication reminders.

### 7. Time-anchored and same-day recall

The user can ask:

> What was I doing at 10 AM?

> What did I do today?

The first returns the saved moment in progress at that time today (the latest one at or up to 30 minutes before it), stating that moment's own time. Spoken times such as "ten AM", "half past ten", or "الساعة العاشرة صباحا" work the same as typed digits, and a time MemoryCue can't read with confidence gets "I don't know" rather than the latest activity. The second lists today's saved moments in order. When nothing was saved, both say so instead of guessing. Both work in English and Arabic.

### 8. Rewind recent moments

The wearer screen shows a strip of the latest saved moments, each with its photo, observation time, and a label saying where the photo came from:

| Label | Photo source |
| --- | --- |
| **Live capture** | a camera capture (`browser_camera`, and later `iphone_camera` or `meta_glasses`) |
| **Uploaded photo** | an uploaded file or a bundled demo scene (`uploaded_image`) |
| **Saved photo** | an unknown origin, such as memories migrated from older versions |

Seeded demo moments without a photo show no label.

**Rewind recent moments** summarizes up to three moments saved in the last ten minutes, in order, and says it is not continuous recording. If nothing was saved in that window, it offers **Show earlier saved moments** instead. Object answers carry the saved photo as evidence and say `Last recorded`, so they never claim an object is still there.

### 9. Caregiver corrections with history

In the caregiver portal's **Saved moments** tab, a linked caregiver can correct a saved object location or name, or a short description. The original capture, photo, and observation time are never rewritten: each correction is stored separately with who made it, when, and the old and new values, and shows as **Caregiver corrected**. The wearer's next answer and rewind use the corrected value. Viewer-only caregivers can see records but not change them.

## Creating Memories

The prototype supports creating a memory from an uploaded image, a browser camera capture, or one of three bundled demo scenes (**Or choose a demo scene**: keys on a table, tea in the kitchen, reading at home). Select an image, enter its time, location, description, and optional activity, then optionally provide an object name such as `keys`.

Uploaded images are stored locally with generated filenames (or in the database when `MEDIA_STORAGE=database`, which the hosted demo uses). When an object is provided, MemoryCue records the observation so later questions use the newest matching memory. The current prototype accepts `.jpg`, `.jpeg`, `.png`, and `.webp` images up to 10 MB.

### AI-assisted image understanding

When the optional external vision provider is configured, select an image and choose **Analyze with AI**. The image is sent to that provider, and MemoryCue returns concise suggestions for the description, location, activity, and visible objects. The suggestions are placed into the editable form for review; no MemoryCue memory record is created until the user chooses **Save memory**.

To enable a provider locally, set these variables in a `.env` file and start the API with that file. `VISION_PROVIDER` is `openai` or `gemini`:

```dotenv
VISION_PROVIDER=openai
VISION_MODEL=<a vision-capable model available to your account>
VISION_API_KEY=<your API key>
```

For Gemini, create a key at https://aistudio.google.com/app/apikey and set `VISION_PROVIDER=gemini` with a vision-capable Gemini model name. Free-tier Gemini requests may be used by Google to improve its products, so use demo photos rather than real personal images.

```powershell
Copy-Item .env.example .env
uvicorn --env-file ../../.env app.main:app --reload
```

The API key is read only by the backend and must never be committed or exposed to the browser. If these variables are blank or missing, image analysis is disabled with a clear response and manual memory creation continues to work.

The bundled demo scenes return fixed, pre-written suggestions without calling any provider, so **Analyze with AI** works for them with no API key, even when a configured key has no quota. Arbitrary photos need a configured provider.

AI-generated metadata is a suggestion, not a fact. Review and edit it before saving.

## Glasses Simulator

The browser-based Glasses Simulator uses the laptop webcam as a stand-in for a future wearable camera. Camera access normally requires `localhost` or HTTPS. The camera never asks for the microphone; microphone permission is requested only when you press a voice button (see below).

1. Open the app locally and choose **Start camera**.
2. Point the camera at a useful moment and choose **Capture image**.
3. Choose **Analyze with AI**, then review or edit the suggested fields.
4. Choose **Save memory** to store the captured image through the normal memory flow.
5. Ask a supported question such as **Where are my keys?** to retrieve the saved context.

Use **Retake** to replace the captured image and **Stop camera** when finished. Capture and analysis are always user-triggered. MemoryCue does not continuously record, analyze frames, or create memories in the background.

Each capture is stored straight away as an unreviewed **Observation** (`source=browser_camera`, with its capture time) through `POST /api/observations`. Nothing becomes a memory until **Save memory**, which creates a reviewed copy linked to the original capture and reuses its photo. Unsaved captures are deleted with their photos after `OBSERVATION_RETENTION_HOURS` (default 168, i.e. 7 days) as long as nothing saved depends on them; reviewed data never expires.

The browser camera is the first `CaptureSource` (`apps/web/app/capture.ts`). A future iPhone or Meta glasses client can send the same request with `source=iphone_camera` or `meta_glasses` without backend changes; no such client exists yet.

### First-person glasses experience

Open [`/experience`](http://localhost:3000/experience) for a guided 3D walk-through of Alex's demo morning, seen through the glasses. A small glasses panel in the corner shows each captured moment (tea, reading, keys on the kitchen counter, leaving), and the walk-through only continues after **Save moment**. At the front door Alex asks **Where are my keys?**: the answer comes from the real `/api/query`, the view turns back to the counter, and a "Last recorded · 10:18 AM" marker appears. **Where is my wallet?** shows the honest "I couldn't find matching saved information" answer. The last step takes typed or spoken questions in English or Arabic.

The scene is built in code with three.js (no external models), uses Alex's seeded data, and does not write anything: **Save moment** here is part of the simulation. Use the arrow keys or **Back**/**Next** to move between steps.

### Layered memory

Under each saved memory, MemoryCue keeps the chain **Observation → Event → Episode → Memory**: raw captures, rule-based events with confidence scores, and episodes that group nearby events. Spoken answers, rewind, and evidence labels use only reviewed or caregiver-provided records; unreviewed observations and inferred events are visible through `GET /api/observations`, `/api/events`, and `/api/episodes` but are never spoken as facts. See [docs/MEMORY_ARCHITECTURE.md](docs/MEMORY_ARCHITECTURE.md).

### Glasses-style memory HUD

The wearer screen leads with one **Ask MemoryCue** box and shows the answer directly beneath it, followed by the camera, **Add a memory**, and the saved-moments strip. While the webcam is active, the same answer also appears in a compact glasses-style HUD over the live camera view; there is no second question box. Both come from the same grounded `/api/query` request.

The cue shows the existing answer directly, including a clear unknown state when MemoryCue has no matching context. Choose **Dismiss** to clear it without stopping the camera. MemoryCue does not continuously analyze video or run background queries. Face recognition is a separate, manually triggered action described below.

### Voice, answer language, and provenance

Questions can be spoken instead of typed. Choose **Ask by voice** next to the question box (no camera needed) and ask one question:

1. The browser asks for microphone permission the first time.
2. Once the browser is actually recording, the button shows the microphone is on (**Stop listening** cancels at any time). Listening stops on its own when you finish speaking, or after 15 seconds.
3. The recognized text appears in the question box and is sent through the same `/api/query` request as a typed question, with the same profile and language. Speech only turns into text; it does not change what MemoryCue knows or how it answers.

Each press is one turn: there is no wake word, no background listening, and speaking never starts the camera, creates a capture, or saves a memory. MemoryCue never receives or stores audio; it only receives the resulting transcript. The browser's built-in speech recognition (Web Speech API) does the speech-to-text: Chrome sends the recognition audio to Google's speech service, Edge uses Microsoft's speech service by default, and Safari (macOS, iPhone, iPad) uses Apple's speech recognition through Siri/Dictation. In the tested Chrome configuration, recognition needs a network connection; offline it fails with a network message. English uses `en-US` and Arabic uses `ar-AE`, following the English/Arabic toggle.

Browser support:

* **Chrome desktop** is the tested and supported demo browser.
* **Edge** is Chromium-based and is expected to behave similarly, but has not been tested.
* **Safari / iOS** recognizes speech only when Siri or Dictation is turned on, and speech recognition is not available in web apps added to the iPhone/iPad Home Screen.
* **Firefox** does not support `SpeechRecognition`, so the voice buttons are hidden and you type instead.
* **Arabic** recognition has been validated in Chrome with synthetic audio only, not yet with real speakers or regional dialects.

If permission is denied, speech recognition is turned off on the device, no microphone is found, nothing is heard, there is no network, or recognition fails, a short message explains it and typing keeps working. Answers are read back with speech synthesis unless **Speak answers** is turned off. Microphone input from physical smart glasses is not implemented.

The **English / العربية** toggle sets the answer language. Arabic answers are built from the same stored records using Arabic templates, so the language never changes what MemoryCue claims to know; stored details such as a saved location are shown as they were entered rather than machine-translated.

A HUD answer lists the records behind it — a readable label, the stored detail, and when it was recorded — so a viewer can see which saved memory, person, object observation, or schedule item produced it. When nothing matches, the HUD shows no sources and states that MemoryCue does not guess.

### Approved known-person recognition

Known-person recognition is opt-in and begins in the existing caregiver **People** section. A caregiver chooses an existing person, uploads a reference photo containing exactly one face, and selects **Enroll reference**. The upload does not create a person automatically. **Replace reference** updates the enrollment and **Remove reference** deletes it.

The backend uses the local `dlib-bin` runtime with the pretrained `face-recognition-models` dlib ResNet encoder and five-point landmark predictor. Embeddings are generated on the local API process using CPU and only the derived 128-dimensional embedding is stored; the reference photo is not retained by this feature. The configurable similarity threshold defaults to `0.65` and `FACE_MATCH_MARGIN` defaults to `0.08`. Similarity is normalized so larger values are better. A match must clear the threshold and exceed the next candidate by the margin; otherwise the result is unknown.

While the webcam is active, choose **Who is this?** to capture and send one current frame to `POST /api/face/recognize`. The wearer sees only a short cue such as:

Choose **What is this?** to read a QR label the caregiver printed for one of that person's **Important objects**. The code is decoded in the browser and only the opaque `memorycue:object:<token>` text goes to `POST /api/objects/scan`, which answers with the caregiver-entered name and the latest saved sighting ("This is your keys. Last recorded on the kitchen counter at 10:18 AM."). Labels from another profile or unrelated QR codes get "This label is not one of your saved objects." Both buttons disappear when the caregiver switches the *Familiar faces and labelled objects* module off.

When a scheduled item's time arrives, `/app` shows a **Now** alert banner (with a short chime, and vibration on phones) even while the camera is off; it fades after ten minutes or when dismissed. If the caregiver gave a person a phone number under **People**, `/app` lists them under **Call a loved one**; each entry is a `tel:` link, so one tap on a phone opens the dialler with that number. Both depend on the *Reminders and alerts* and *Calls to loved ones* modules being on.

```text
Sarah
Your daughter
```

or:

```text
I couldn't match this person to an enrolled face.
```

There is no global face database, public-figure or stranger search, internet identity lookup, automatic enrollment, continuous scanning, relationship inference, or biometric authentication. Names and relationships come from the caregiver-managed `Person` record. This is a research prototype, not production biometric security.

## Development Profiles

The local prototype includes a clearly labeled **Demo profile** selector for two deterministic users: Alex and Jordan. Choose a profile to view its isolated memories, people, schedule, object observations, and camera-cue answers. Changing profiles clears the current question result and any unsaved camera memory so captured information cannot be saved under the wrong profile.

This selector is a development convenience, not authentication. The browser sends the selected profile ID in the `X-MemoryCue-User-Id` request header, and the API uses it to scope personal data. The demo seed is a local reset operation that recreates both profiles. The caregiver page uses a separate simulated identity and explicit patient links for this prototype; production identity, consent, and audit controls remain future work.

## Example

A simulated day might contain:

```text
10:00 AM — Making tea in the kitchen
10:10 AM — Reading in the living room
10:18 AM — Keys seen on the kitchen counter
10:25 AM — Preparing to leave for a walk
```

Later, the user asks:

> Where are my keys?

MemoryCue responds:

> I last saw your keys on the kitchen counter at 10:18 AM.

The distinction matters: the system reports what it remembers seeing rather than pretending it knows where the keys are now.

## Caregiver Setup

The `/caregiver` page is a small development prototype for trusted patient context. Select a simulated caregiver, choose one of the patients explicitly linked to that caregiver, and manage:

* patient profile details and response preferences;
* which of the seven glasses modules are switched on for that person (faces and labelled objects, reminders, location tracker, zoom, activity and fall-risk monitoring, calls to loved ones, vital signs); modules that need phone sensors or a simulated companion device are labelled as such;
* known people and relationships;
* important object definitions;
* schedule items; and
* short caregiver notes.

Maya is linked to Alex, while Sam is linked to Jordan. The API checks that relationship and the requested permission on every caregiver operation, so the setup page does not expose unlinked patients. Important object definitions are separate from observed object history, and caregiver notes are stored for setup context but are not automatically sent to the vision provider or query prompt. Face enrollment uses the same `manage_people` permission.

The caregiver selector is development-only and not secure authentication. There is no caregiver invitation, consent workflow, password login, or production healthcare portal. Taylor is included as a read-only demo caregiver for permission testing.

Example patient context:

```text
Sarah
Relationship: Daughter
Response style: Short, calm reminders
```

The example person and schedule are loaded by the deterministic demo seed, which resets Alex, Jordan, Maya, Sam, and Taylor. After a caregiver changes a person or schedule item, the wearer-facing patient experience reads the same stored record.

## Future Smart Glasses Integration

The initial prototype runs entirely as software. The Glasses Simulator uses a laptop webcam to approximate a first-person wearable camera, while uploaded images remain supported as a separate input.

The architecture is intended to later support wearable devices such as Meta AI glasses.

A future version could use:

* first-person camera input;
* microphone input from the glasses themselves;
* open-ear audio responses;
* wearable display prompts where supported.

The software prototype allows the memory system to be developed and tested before physical hardware is required.

## Project Structure

```text
.
├── apps/
│   ├── web/          # Next.js app: product page, wearer HUD, caregiver portal, demo tools
│   │   └── tests/    # Playwright browser tests
│   └── api/          # FastAPI + SQLAlchemy backend
│       └── tests/    # pytest suite
├── wearable/         # placeholders for future device clients (no code yet)
├── fixtures/
├── docs/
├── vercel.json       # single Vercel project for web + API
├── AGENTS.md
└── README.md
```

## Project Status

**Current stage:** layered memory with the browser camera as the first capture source (Stage 13), on top of voice, Arabic answers, rewind, caregiver corrections, and the hosted demo

The project is currently focused on building the core memory loop:

```text
observe → remember → retrieve → assist
```

See:

* [MVP definition](docs/MVP.md)
* [Architecture](docs/architecture.md)
* [Memory architecture (Observation → Event → Episode → Memory)](docs/MEMORY_ARCHITECTURE.md)
* [Frontend audit](docs/AUDIT_FRONTEND.md)
* [Deploying to Vercel](docs/DEPLOY.md)
* [OurLife reference and licensing notes](docs/OURLIFE_REFERENCE.md)

## Run Locally

Start the backend from `apps/api`:

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

`requirements.txt` holds the runtime dependencies alone so the API fits a serverless deployment; `requirements-dev.txt` adds the server, the test tools, and the local face-recognition stack. See [docs/DEPLOY.md](docs/DEPLOY.md) for hosting the demo on Vercel.

The local face-recognition dependencies include a prebuilt `dlib-bin` runtime and roughly 100 MB of pretrained model data. It runs on CPU and avoids a Visual C++ build on supported Windows/Python combinations; no GPU or cloud face API is required. If it is not installed or cannot be configured, ordinary memory features still work and face enrollment reports a clear configuration error.

On Windows PowerShell, activate the environment with:

```powershell
.\.venv\Scripts\Activate.ps1
```

In a second terminal, start the frontend:

```bash
cd apps/web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the product page. Choose **Try MemoryCue** or open [http://localhost:3000/app](http://localhost:3000/app) for the wearer experience. Use [http://localhost:3000/demo](http://localhost:3000/demo) to choose **Alex** or **Jordan**, select **Reset all data and load demo**, and inspect saved answers. That reset replaces all prototype data before loading samples for both profiles. Open [http://localhost:3000/caregiver](http://localhost:3000/caregiver) for the caregiver setup page, select Maya, Sam, or Taylor, and manage only the linked profile information. The backend uses a local SQLite database by default. AI image understanding is optional and uses an external vision provider when configured; follow the configuration above when you want to enable it.

The local prototype stores timestamps as naive local wall-clock values. The browser and backend use their local time for manual/camera entries and the demo schedule; timezone-aware API timestamps are converted to the backend's local time before storage.

Copy `.env.example` to `.env` for the optional settings: `VISION_PROVIDER`/`VISION_MODEL`/`VISION_API_KEY` for photo analysis, `DATABASE_URL` for Postgres instead of SQLite, `MEDIA_STORAGE=database` to keep photos in the database, `OBSERVATION_RETENTION_HOURS`, and the `CUE_*` timings. None are required to run the demo.

### Tests

```bash
cd apps/api && .venv/bin/python -m pytest -q          # backend
cd apps/web && npx tsc --noEmit && npm run build       # frontend typecheck and build
cd apps/web && npx playwright test                     # browser tests (mock the API)
```

The PostgreSQL tests in `apps/api/tests/test_memory_architecture_postgres.py` are skipped unless `MEMORYCUE_TEST_POSTGRES_URL` points at a Postgres database.

To try optional cues locally, reset and load the demo data, then use `/caregiver` to add a schedule item within the next 30 minutes for Alex or Jordan. Open `/app`, select the same profile, start the camera, and leave **Optional cues** turned on. The cue appears over the camera preview, can be dismissed, and will not immediately repeat. `/demo` includes a **Current cue** panel for inspecting the profile-scoped result without using the camera.

## Safety and Scope

MemoryCue is an experimental assistive technology prototype.

It is **not**:

* a medical device;
* a diagnostic system;
* a replacement for caregivers;
* a replacement for medical professionals; or
* a medical or medication reminder system.

The project focuses on memory retrieval and everyday support rather than diagnosis or treatment.

## Vision

The goal is to explore whether AI can provide a quiet, respectful form of memory assistance that helps people stay more independent and connected to the people and routines around them.
