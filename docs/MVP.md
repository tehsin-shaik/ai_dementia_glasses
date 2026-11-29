# MemoryCue MVP

The scope document. Each section below is one capability the prototype has today, in the order it was added; the last sections list the questions the demo must answer, the seeded demo data, and what is deliberately *not* in scope. Read this before changing behaviour; `AGENTS.md` asks that scope changes update this file.

<p align="center"><img src="images/architecture.svg" alt="Capture → Perception → Observation → Event → Episode → caregiver review → Memory; Ask → Understand → Retrieve → Answer or abstain" width="900"></p>

## MVP Goal

Build a browser-based software prototype that explores how reviewed, saved context could support a future smart-glasses experience.

No physical glasses are required.

The MVP proves this loop:

```text
Capture an image
    -> review or edit the details
    -> save a structured record
    -> ask about it later
    -> return a grounded answer
```

The system should retrieve information that has been observed or explicitly provided. It should not invent personal information.

Stage 8 extends the reactive memory loop with a limited proactive loop:

```text
Evaluate stored patient context
    -> select one explainable cue
    -> show it only in an active, visible HUD
    -> acknowledge that presentation
    -> let the wearer dismiss or disable it
```

## Memory Creation

The prototype supports manual memory creation from an uploaded image and metadata. A user can provide an image, timestamp, location, description, optional activity, and optional object name such as `keys`.

Uploaded images are stored locally with generated filenames. When an object name is provided, the system creates an object observation linked to the memory. Later object questions use the newest matching observation.

When configured, the Stage 3 vision flow analyzes an uploaded image and proposes normalized description, location, activity, and visible objects. The user must review or edit those suggestions and explicitly save the memory. Analysis alone does not create a memory and the manual workflow remains available without AI credentials.

The current prototype accepts `.jpg`, `.jpeg`, `.png`, and `.webp` images up to 10 MB.

## Glasses Simulator

Stage 4 adds a browser-only webcam simulator. The user can start the camera, capture one frame, send that frame through the existing vision-analysis endpoint, review or edit the suggestions, and explicitly save it through the existing memory endpoint. Captured frames use the same image and retrieval flow as uploaded images.

Camera access normally requires `localhost` or HTTPS. The camera does not request microphone access, continuously analyze video, record in the background, or capture frames automatically. The user must trigger each capture and save.

## Glasses-style Memory HUD

Stage 5 adds a wearer-facing HUD to the live camera view. The wearer asks through the single question box at the top of the screen, and its answer appears directly beneath it; while the webcam is active, the same answer is also shown in the HUD over the live view. The HUD reuses the existing `/api/query` request and displays its grounded answer without exposing source IDs in the wearer view.

The HUD supports idle, querying, result, unknown, and error states. A cue can be dismissed without stopping the camera. The manual HUD does not analyze video; Stage 8 adds a separate, low-frequency poll of stored context for proactive cues. Stage 7 adds a separate explicit face-recognition action.

## Voice, Answer Language, and Provenance

Stage 9 makes the HUD usable hands-free and makes grounding visible.

* **Voice in and out.** The wearer can press **Ask by voice** on the question form (no camera needed) to dictate one question through the browser Web Speech API, and answers are read aloud through speech synthesis. Speech-to-text only produces text: the transcript is placed in the question box and submitted through the same `/api/query` request as a typed question, with the same profile and language (`en-US` or `ar-AE`). There is no voice-specific endpoint or retrieval.
* **Voice turn.** Microphone permission is requested only when a voice button is pressed. A turn moves through requesting permission, listening (shown only once the browser reports that audio capture has started), and processing, then shows the transcript or an error. It ends when speech ends, after 15 seconds, on **Stop listening**, or when the profile or language changes. Permission denied, speech recognition turned off on the device, no microphone, no speech, an empty transcript, a timeout, and recognition errors each show a clear message, submit nothing, and leave typing available. Browsers without Web Speech support hide the voice buttons.
* **Audio privacy.** There is no wake word or background listening, and speaking never starts the camera, creates an Observation, or saves a Memory. MemoryCue never receives or stores audio; it receives only the resulting transcript. Recognition is done by the browser's speech service: Chrome sends the recognition audio to Google's speech service, Edge uses Microsoft's speech service by default, and Safari/iOS uses Apple's speech recognition through Siri/Dictation. In the tested Chrome configuration recognition requires a network connection.
* **Voice support limits.** Chrome desktop is the tested and supported demo browser; Edge is untested. Safari/iOS needs Siri or Dictation enabled and does not offer recognition in Home Screen web apps. Firefox does not support `SpeechRecognition`, so the app falls back to typing. Arabic recognition has been validated in Chrome with synthetic audio, not yet with real speakers or dialects. Browser speech recognition is a prototype choice for the laptop demo, not the speech layer for future phone or glasses clients, which would send their own transcript to the same `/api/query`.
* **Answer language.** An English/Arabic toggle sets the request language. Arabic answers are assembled from the same stored records with Arabic templates, so switching language never changes what the system claims to know. Arabic object words such as `مفاتيحي` map to the stored object names.
* **Provenance.** A result shows the records behind it: a human-readable label, the stored detail, and when it was recorded. An unknown result shows no sources and states that MemoryCue does not guess.

## Rewind Recent Moments

Stage 10 adds `GET /api/rewind` and a saved-moments strip on the wearer screen.

* **Saved moments only.** The strip shows the latest saved memories for the selected profile with their photo, description, full observation date and time, and where its photo came from, read from the source of the observation behind the memory: **Live capture** (`browser_camera`, `iphone_camera`, `meta_glasses`), **Uploaded photo** (`uploaded_image`, including the bundled demo scenes), **Saved photo** (`other` or unclear, such as migrated memories), while seeded demo rows without a photo carry no label. Nothing enters the strip before the wearer reviews and saves it.
* **Ten-minute recap.** **Rewind recent moments** summarizes at most three saved moments from the last ten minutes in chronological order. The recap names how many moments it covers and states that it is not continuous recording.
* **Empty window.** When nothing was saved in the window, the recap says so and offers **Show earlier saved moments**. Earlier moments are labelled as earlier, never described as recent.
* **Evidence.** Object answers carry the saved photo alongside the stored detail and observation time, and last-seen answers say `Last recorded` so they never imply an object is still there.

Rewind does not add background recording, continuous capture, or any new inference: it re-reads rows the wearer already saved.

## Caregiver Correction of Saved Details

Stage 11 lets a linked caregiver correct one saved detail and have the wearer's next answer reflect it.

* **Scope.** A **Saved moments** tab lists the profile's saved moments. A caregiver with `manage_objects` can correct a recorded object location or name; a caregiver with `manage_notes` can correct a short reviewed description. Viewer-only caregivers see the same records with every control disabled, and the backend rejects their corrections.
* **The original is kept.** A correction never rewrites the capture, its photo, or the time it was observed. Each change is stored as its own row with the caregiver, the correction time, and the old and new values, and is shown as **Caregiver corrected** beside the untouched observation time.
* **Corrections flow forward.** Object answers, provenance, and rewind recaps read the corrected value. A moved object is still recorded as a new observation, and retrieval picks the newest observation, so history is never rewritten to hide a move.

Correction is caregiver-initiated only. There is no automatic learning, no inference of what a record "should" say, and no deletion of saved moments.

## Time-anchored Recall, Second Vision Provider, and Durable Photos

Stage 12 adds three small capabilities identified while reviewing comparable prototypes (see `docs/RELATED_WORK.md`). All three are independent implementations inside MemoryCue's existing modules.

* **Time-anchored recall.** "What was I doing at 10 AM?" (or `ماذا كنت أفعل الساعة 10 صباحًا؟`) answers with the saved moment in progress at that time today: the latest saved moment at or up to 30 minutes before it. The answer states the saved moment's own time. Spoken times are understood too: "ten AM", "ten thirty", "half past ten", "quarter to eleven", "noon", and Arabic "الساعة العاشرة صباحا", "العاشرة والنصف", "الحادية عشرة إلا ربع". No saved moment in that window, an impossible time, or a time MemoryCue cannot read with confidence returns the standard unknown answer; a question that names a time never falls back to the latest activity.
* **Gemini as an alternative vision provider.** `VISION_PROVIDER` accepts `openai` or `gemini`. Exactly one provider is configured at a time, both use the same instructions, schema, and validation, and suggestions still require review before saving. Bundled demo scenes never call either provider.
* **Durable hosted photos.** With `MEDIA_STORAGE=database`, uploaded images are stored as rows in the configured database in the same transaction as the memory, so hosted photos survive serverless instance recycling. The default remains local files under `MEDIA_DIR`.

These do not add summaries generated by a model, background capture, wearable hardware, or WebSockets.

## Layered Memory: Observations, Events, and Episodes

Stage 13 places three layers beneath saved memories so the system can later accept continuous captures from any device. See `docs/MEMORY_ARCHITECTURE.md`.

* Every capture becomes an **Observation** tagged with its `source` (`browser_camera`, `iphone_camera`, `meta_glasses`, `uploaded_image`, or `other`). `POST /api/observations` accepts captures without review; `POST /api/memories` still saves reviewed moments, now through the same ingestion service.
* Deterministic rules turn observations into confidence-scored **Events** only when explicit evidence supports them; an observation may have none.
* Nearby events are grouped into **Episodes** after capture, never during it.
* Saved **Memories** keep their ids and behavior and link to the observations, events, and episode behind them.
* Existing memories are backfilled at startup without inventing end times, people, coordinates, or source hardware.
* "What did I do today?" lists today's saved moments in order.
* The browser camera is the first **CaptureSource**: each user-triggered capture is stored as an unreviewed `browser_camera` Observation with its capture time, and Save memory reviews that capture instead of uploading the photo again. Captures are never analyzed or saved as memories automatically.
* An unsaved capture is deleted with its photo once it is older than `OBSERVATION_RETENTION_HOURS` (default 168) and nothing saved depends on it. Reviewed data never expires. Cleanup runs for the capturing user after each capture; there is no cleanup endpoint or scheduler.

Spoken answers still use only reviewed records. Unreviewed observations and rule-inferred events are visible through `GET /api/observations`, `/api/events`, and `/api/episodes` with their confidence, but are never spoken as facts. Episode titles and summaries are templated from stored fields, not generated by a model. This stage adds no continuous recording, wearable hardware, vector database, or behavioral prediction.

## Proactive Context Cues

Stage 8 adds a small rule-based `CueEngine` behind `GET /api/cues`. The endpoint uses the current `X-MemoryCue-User-Id` and returns at most one current cue for that patient. Cues are normalized, explainable records with a source ID, priority, and optional expiration.

The current rules are deliberately narrow:

* `schedule_upcoming`: a same-day schedule item in the next 30 minutes by default;
* `recognized_person`: the latest successful explicit **Who is this?** event within a short window, using the stored `Person` name and relationship; and
* `important_object`: a caregiver-marked important object with a recent last-seen observation and a recent activity explicitly matching a leaving-related phrase.

Recognition cues have the highest priority, followed by schedule cues and then important-object cues. `GET /api/cues` evaluates and returns at most one cue without changing presentation state, so repeated polls and the demo inspector cannot consume it. Once the wearer HUD is active, visible, idle, and actually showing the cue, the client acknowledges it through `POST /api/cues/present`. That acknowledgement starts the patient-scoped configurable 20-minute cooldown. Repeating the same presentation ID is idempotent and does not extend the cooldown; a dismissal prevents that cue key from returning. Each recognition creates a new cue key, so a recognition cue is also suppressed while another recognition of the same person was shown or dismissed within the cooldown; seeing someone twice does not repeat the cue. The wearer can turn proactive polling off; manual questions, camera capture, and explicit face recognition remain available.

The cue engine never infers medical needs, medication compliance, emotion, confusion, distress, wandering, falls, or behavioral anomalies. It does not continuously inspect video or perform background face recognition. It evaluates stored context only.

## First-person Glasses Experience

The `/experience` page is a guided, first-person simulation of the future glasses display, for demos and judging. A procedural three.js apartment (kitchen, living room, hallway; no external models) replays Alex's seeded morning in seven steps: four captured moments (tea 10:00, reading 10:10, keys on the kitchen counter 10:18, preparing to leave 10:25), then "Where are my keys?", "Where is my wallet?", and free-form questions with suggestions.

* **Explicit save.** Each captured moment shows "Keep this moment?" and the walk-through does not continue until **Save moment** is pressed. This Save is local to the simulation: it does not write Observations or Memories; the page says so. The moments match Alex's seeded records.
* **Real answers.** Every question goes to the existing `/api/query` as Alex (profile `1`) in the selected language. The page renders only the returned answer and its sources. When a keys answer has evidence, the camera walks back toward the counter and a "Last recorded" marker appears over the keys. An `unknown` answer shows no sources and says MemoryCue does not guess. A failed request shows an error, never an answer.
* **Voice and language.** The free-form step reuses the browser voice input (`startSpeechInput`) and the optional spoken answers. The English/Arabic toggle switches all page text, the request language, and the recognition language. Changing step or language cancels listening, stops speech, and drops late answers.
* **Scope.** No camera, microphone, or data is used until the user acts. Without WebGL the scene is replaced by a note and the glasses panel still works; reduced-motion users get instant viewpoint changes. It is not a model of real Meta hardware.

## Development Identity and User Scoping

Stage 6A adds two deterministic local demo profiles, Alex and Jordan. The browser's **Demo profile** selector sends the selected user ID in the `X-MemoryCue-User-Id` header. Query answers, memory creation and listing, people, schedules, object observations, vision analysis, and media access are scoped to that user. Switching profiles clears visible answers and unsaved camera/form state.

This is explicit development identity only; it is not authentication or authorization. The demo seed resets both profiles and their data. Production identity, production caregiver authorization, consent, and permissions remain outside this MVP.

## Caregiver Profile Management

Stage 6B adds a small caregiver setup page at `/caregiver`. Development caregivers Maya, Sam, and Taylor are linked explicitly to patient users: Maya manages Alex, Sam manages Jordan, and Taylor can view Alex without modification permissions. The setup API supports patient profile preferences, text-only known people, important object definitions, schedule items, and short caregiver notes.

Caregiver requests use a separate `X-MemoryCue-Caregiver-Id` header and a centralized link/permission check. Caregivers can only view or modify data for linked patients, and mutations require the matching management permission. These records are the same `Person` and `ScheduleItem` data used by the wearer-facing retrieval system, so caregiver edits are visible in patient queries.

Important object definitions describe things a caregiver considers useful; they do not create `ObjectObservation` history. Profile bio, home context, and response style are stored but do not currently alter wearer answers or cues. Caregiver notes are stored for setup context and are not automatically included in answers, cues, or AI prompts. The caregiver identity mechanism is simulated and not production authentication; invitations, consent workflows, passwords, and production biometric security remain out of scope.

## On-demand Glasses Modules

Stage 9 turns MemoryCue from a single question-and-answer view into a small set of on-demand assistive modules that a caregiver switches on per person. The registry in `apps/api/app/modules.py` is the only list of modules; the API never invents one. The seven modules are: familiar faces and labelled objects (`recognition`), reminders and alerts (`reminders`), location tracker (`tracker`), zoom in and out (`zoom`), activity and fall-risk monitoring (`motion`), calls to loved ones (`calls`), and vital signs (`vitals`).

Each module declares where it can honestly run. `browser` modules work in any browser. `phone` modules need a phone's geolocation or motion sensors and stay inactive on a laptop. `simulated` modules (vital signs) have no browser API, so the prototype reads a companion device that is always labelled as simulated in the wearer and caregiver views. None of this is medical monitoring, diagnosis, or an emergency service.

Caregivers with `manage_profile` permission see a **Glasses modules** tab at `/caregiver` with one switch per module (`GET`/`PATCH /api/caregiver/patients/{id}/modules`). Every module is on by default; a switched-off module disappears from the wearer's module strip on `/app` (`GET /api/modules`, scoped to the selected profile). Module state is stored per patient in `patient_modules` and never changes stored memories, retrieval, or answers.

## QR-Labelled Objects

Stage 10 gives the `recognition` module its second half: objects a caregiver has already listed under **Important objects** can carry a printed QR label. Every important object gets an opaque `label_token` (random hex, stored in `important_objects.label_token`; existing rows are backfilled on startup). The caregiver page shows a **QR label** for each object, rendered in the browser from `memorycue:object:<token>`; the sticker therefore holds no name and no patient identity.

With the camera on, the wearer chooses **What is this?**. The browser decodes the QR code locally (`jsqr`) and sends only the decoded text to `POST /api/objects/scan`, scoped to the selected profile. The answer repeats the caregiver-entered name and notes, plus the latest saved sighting when one exists ("This is your keys. Last recorded on the kitchen counter at 10:18 AM."). A label from another profile, an unrelated QR code, or no code in view all produce an unknown answer; no object is ever guessed from appearance. **Who is this?** and **What is this?** are hidden when the caregiver switches the `recognition` module off.

## Reminders, Alerts, and Calls to Loved Ones

Schedule items already produce a *Coming up* cue shortly before their time. When an item's time arrives, `GET /api/cues` returns a higher-priority `schedule_due` cue ("It's time: Take morning tablets (8:45 AM).") for `CUE_SCHEDULE_DUE_MINUTES` (default 10) after the scheduled time, then it expires on its own. On `/app` the due cue is shown as an alert banner even while the camera is off, with a short browser chime and, on phones that support it, a vibration. Dismissing it reveals the next cue. The banner and sound disappear when the caregiver switches the *Reminders and alerts* module off.

People in the caregiver **People** section may have an optional phone number (`phone`, digits with `+ ( ) - .` and spaces). `GET /api/contacts` lists the selected profile's people that have one; `/app` renders them under **Call a loved one** as `tel:` links, so on a phone one tap opens the dialler with the caregiver-entered number. No call is placed from the browser itself and no number is inferred. The section is hidden when the *Calls to loved ones* module is off.

## Phone App (Expo)

`apps/mobile` is an Expo / React Native client for the wearer that uses the same API and the same identity header as the web app. It exists because the modules that need a phone cannot run in a laptop browser: spoken answers and the day at a glance (`Home`), due-reminder sound, vibration and notification beside a plan of the home (`Reminders`), saved moments and the people the caregiver listed (`Memories`), camera with QR scanning and zoom (`See`), one-tap dialling (`Call`), GPS distance from a safe place kept only on the phone, a rule-based activity reading from the accelerometer, and a clearly labelled simulated vitals card (`Safe`). Quick actions for modules the caregiver switched off are hidden. The app saves nothing new on its own; every answer comes from `/api/query`, `/api/face/recognize`, `/api/objects/scan`, `/api/cues`, `/api/schedule`, `/api/memories`, `/api/people` and `/api/contacts`; the only thing it writes is a memory the wearer adds with a photo through `/api/memories`. The activity reading comes from a small classifier trained on public phone-accelerometer data (`research/motion`, numbers in `docs/EVALUATION.md`) that names still, walking, stairs or fast movement; a separate threshold notes jolts. It is not fall detection.

## Approved Known-Person Recognition

Stage 7 adds opt-in recognition for people already present in a patient's caregiver-managed `Person` records. A caregiver with `manage_people` permission uploads a reference image containing exactly one face. The local API converts it to a pretrained dlib 128-dimensional ResNet embedding through the `dlib-bin` runtime and `face-recognition-models` package, then stores only that derived embedding in a patient-scoped enrollment row.

The patient can then start the webcam and choose **Who is this?**. The simulator captures one frame and compares it only with enrolled people belonging to the selected patient. A configurable similarity threshold (`FACE_MATCH_THRESHOLD`, default `0.65`) and ambiguity margin (`FACE_MATCH_MARGIN`, default `0.08`) make larger-is-better scores conservative: weak or close matches return unknown. Several reference faces of one person count as one candidate, so the margin is only measured against a different person. An unknown response carries an `outcome` (`no_enrollment`, `no_face`, `multiple_faces`, `low_confidence`, or `ambiguous`) so the HUD can say why without showing a score. `POST /api/face/recognize?diagnostics=true` additionally returns the best and second scores with the threshold and margin for development; the wearer app never requests it, and embeddings are never returned. The name and relationship in a recognized cue are read from the stored `Person` record; they are never inferred from appearance.

This prototype has no global search, stranger or public-figure identification, internet lookup, auto-enrollment, continuous scanning, raw embedding API, cloud face provider, biometric authentication, or production security guarantees. No reference image is retained by the enrollment feature.

## Question Understanding

The intent of a question (object location, recent or time-anchored activity, today's recall, schedule, person, or unknown) is read by a small learned classifier (`apps/api/app/intent_model.py`, trained in `research/retrieval`, numbers in `docs/EVALUATION.md`) instead of keyword rules, so ordinary rewordings in English and Arabic reach the right retrieval. Deterministic checks stay in front of it: advice, future and yes/no questions are never recall, activity questions must be about the wearer, and clock times are parsed by rules. The classifier never produces an answer; every answer still comes only from the wearer's stored records, and an intent with no supporting record is answered with unknown. `MEMORYCUE_INTENT=rules` switches back to the original rules for comparison.

## Activity Events

Observations are grouped into an activity event by a small learned scorer (`apps/api/app/activity_model.py`, trained in `research/events` on the Breakfast Actions labels, numbers in `docs/EVALUATION.md`) that names ten everyday kitchen activities from the objects and verbs seen in the last few captures, and abstains when fewer than two things or no clear activity are present. Cue-word rules still cover what it was not trained on (getting ready to leave, general food preparation). Inferred events stay caregiver-review material and never become wearer answers on their own. `MEMORYCUE_ACTIVITY=rules` disables the scorer for comparison.

## Questions the MVP Must Answer

### 1. What was I doing?

Recall the user's most recent saved activity and when it was saved ("Your last saved moment, at 10:25 AM: preparing to leave."). With a clock time ("What was I doing at 10 AM?", spoken or numeric) the `time_anchored_activity` intent returns the saved moment in progress at that time, or unknown when none was saved in the 30 minutes before it or the time cannot be resolved.

### 2. Where are my keys?

Return the last observed location of the keys.

The assistant must say:

> "I last saw your keys..."

rather than claiming the keys are definitely still there.

### 3. Who is Sarah?

Retrieve the deterministic demo's stored person record. A linked caregiver can update that text-only relationship through the setup page.

Example:

```text
Sarah
Relationship: Daughter
```

Camera-based **Who is this?** recognition is a separate Stage 7 flow and does not replace this text lookup.

### 4. What am I doing today?

Return the user's simple daily schedule.

### 5. What did I do today?

List today's saved moments in order, citing the episodes they belong to, or say it does not know when nothing was saved (`today_recall` intent).

### Questions that must stay unknown

Questions about obligations or the future ("What was I supposed to do?", "What should I do next?"), medication taking ("Did I take my medicine?"), other people's belongings, things said by others, and bare ambiguous times ("What happened at 10?") return the unknown answer with no sources. MemoryCue stores no evidence that could support them. `tests/evaluation/scenarios.json` holds the deterministic question set that checks these rules.

## MVP Demo Data

Eventually the demo should support scenes similar to:

```text
10:00 - Kitchen - making tea
10:10 - Living room - reading
10:18 - Kitchen - keys visible on counter
10:25 - Hallway - preparing to leave
```

Known person:

```text
Sarah
Relationship: daughter
```

Example schedule:

```text
10:30 - Walk
15:30 - Sarah visits
18:00 - Dinner
```

## Explicit MVP Non-Goals

The first MVP does not include:

- real Meta glasses integration;
- global or continuous face recognition;
- geofencing;
- emergency dispatch, fall alarms sent to emergency services, or clinical vital-sign monitoring;
- medication confirmation;
- medical diagnosis;
- dementia diagnosis;
- voice cloning;
- wake words, background listening, or stored audio;
- machine translation of stored records;
- Meta Quest;
- continuous video recording;
- production authentication;
- complex RAG infrastructure;
- more than one simultaneously active AI provider, or AI-generated summaries of a day; or
- a mobile application.

These may be considered later. Stage 8 also does not include continuous autonomous monitoring, medical or medication reminders, push notifications, WebSockets, routine-learning models, or behavioral inference.
