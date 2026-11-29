<p align="center">
  <img src="docs/images/memorycue-ad.gif" alt="MemoryCue: a pair of smart glasses on a table; the lens lights up with the question “Where did I leave my keys?” and answers “Your keys are on the kitchen counter.”" width="960">
</p>

<p align="center"><img src="docs/images/memorycue-mark.svg" alt="MemoryCue mark" width="72"></p>

<h1 align="center">MemoryCue</h1>

<p align="center">
  <strong>Hands-free memory support that answers only from what it has actually seen.</strong><br>
  <a href="https://ai-dementia-glasses.vercel.app">Live demo</a> ·
  <a href="#4-results">Results</a> ·
  <a href="docs/EVALUATION.md">Evaluation report</a> ·
  <a href="docs/MEMORY_ARCHITECTURE.md">Memory architecture</a> ·
  <a href="apps/mobile/README.md">Phone app</a> ·
  <a href="#8-getting-started">Run it</a>
</p>

<p align="center">
  <img alt="API" src="https://img.shields.io/badge/API-FastAPI-0f766e">
  <img alt="Web" src="https://img.shields.io/badge/Web-Next.js-111827">
  <img alt="Phone" src="https://img.shields.io/badge/Phone-Expo%20%2F%20React%20Native-1e293b">
  <img alt="Languages" src="https://img.shields.io/badge/Languages-EN%20%C2%B7%20AR-334155">
  <img alt="Tests" src="https://img.shields.io/badge/Tests-500%2B%20automated-2f6b4f">
  <img alt="Status" src="https://img.shields.io/badge/Status-research%20prototype-b45309">
</p>

> **Status.** A software research prototype. No MemoryCue glasses exist; everything runs in a browser or on a phone against one API, and the banner is a concept render. MemoryCue is not a medical device and makes no diagnostic claims.

## Abstract

People living with memory loss lose the thread of ordinary moments: what they were doing, where they put the keys, who just walked in, what today holds. General-purpose assistants answer such questions fluently, and that is the problem: a confident guess about someone's own life is worse than silence. **MemoryCue** is an assistive-memory system designed around one rule: *it may only say what it can show.* Captures from a camera (today a browser or phone, later glasses) are described by a vision model and stored as **Observations**; a learned **activity scorer** groups them into **Events** and **Episodes**; a caregiver confirms or corrects before anything becomes a sayable **Memory**. When the wearer asks a question, in English or Arabic, by voice or text, a learned **intent classifier** decides what is being asked, deterministic checks keep advice and medical questions out, and a retrieval layer answers in one short sentence from the wearer's own records, citing them, or says "I don't know". We evaluate each learned component against the rules it replaced on public or held-out data: question understanding improves from 0.59 to 0.85 accuracy on 819 held-out paraphrases while the rate of out-of-scope questions that receive an answer drops from 8 % to 0 % end to end; activity recognition from a quarter of an activity improves from 0.46 to 0.90 on 52 unseen participants; a phone motion classifier reaches 0.93 balanced accuracy within-dataset and 0.75–0.79 across datasets it never saw. The system is open, deterministic to test, and ships with 500+ automated tests. Its limits are stated as plainly as its results: no user study yet, no hardware, no clinical claim.

## Contents

1. [Introduction](#1-introduction)
2. [What MemoryCue does](#2-what-memorycue-does)
3. [Method](#3-method)
4. [Results](#4-results)
5. [Caregiver loop and safety design](#5-caregiver-loop-and-safety-design)
6. [Limitations](#6-limitations)
7. [Conclusion and future work](#7-conclusion-and-future-work)
8. [Getting started](#8-getting-started)
9. [Repository](#9-repository)
10. [Data and model credits](#10-data-and-model-credits)

## 1. Introduction

Dementia and milder memory impairment take away something subtle before they take away anything dramatic: the ability to trust one's own recent past. The questions that follow are small ("Did I already take the kettle off?", "Where did I leave my keys?", "Who is this?") and they arrive many times a day. Each unanswered one costs confidence, and each one answered by a caregiver costs a little independence.

Smart glasses are an obvious place to help: they see what the wearer sees and can speak quietly into one ear. Large multimodal models are an obvious way to interpret what they see. But the obvious combination has a failure mode that matters more here than anywhere: a language model asked "where are my keys?" will produce a plausible kitchen counter whether or not it ever saw one. For a person who cannot check the answer against their own memory, a fluent wrong answer is not a minor error.

MemoryCue is our attempt to build the helpful version. Its design question is not "how much can the AI say?" but "**what can the system support, and how does it show that?**"

<p align="center">
  <img src="docs/images/architecture.svg" alt="Architecture: Capture → Perception → Observation → Event → Episode, with caregiver review producing Memories; Ask → Understand → Retrieve → Answer or abstain." width="960">
</p>

The flow the whole system is built to make true:

```text
the system sees  →  remembers  →  understands what I asked  →  retrieves my own context  →  gives only what it can support  →  shows me why
```

**Contributions.**

- A layered memory model (Capture → Observation → Event → Episode → Memory) in which inferred and unreviewed material is kept separate from what may be spoken to the wearer, with provenance on every answer ([§3.2](#32-layered-memory)).
- A learned question-understanding step for an assistive setting, trained on 476 English/Arabic paraphrase families, evaluated with grouped folds against the hand rules it replaced, and wrapped in deterministic vetoes so that advice, future and medical wording can never become recall ([§3.4](#34-question-understanding), [§4.1](#41-question-understanding)).
- A learned activity scorer for the Observation → Event step, trained on the Breakfast Actions labels and evaluated on unseen participants for *early* recognition, shipped with abstention and a confidence that the caregiver sees ([§3.3](#33-activity-events), [§4.2](#42-activity-events)).
- A phone motion classifier trained on two public IMU datasets with cross-dataset transfer results, running on the handset and labelled honestly (it is not fall detection) ([§3.5](#35-motion-on-the-phone), [§4.3](#43-motion-classifier)).
- An end-to-end retrieval benchmark that re-asks the evaluation scenarios through 1,187 paraphrases and measures not only whether the right sources are cited but whether out-of-scope questions are refused ([§4.1](#41-question-understanding)).
- A complete open prototype: web product page with an explorable glasses concept, wearer app in the browser and on the phone, caregiver portal, first-person 3D experience, and 500+ deterministic tests.

## 2. What MemoryCue does

<p align="center">
  <img src="docs/images/site-hero.webp" alt="MemoryCue product page: 'Memory, in plain sight.' with the glasses concept" width="960">
</p>

The wearer asks, by voice or text, and hears one short answer with its source:

| Question | Answer (from the seeded demo day) |
|---|---|
| *What was I doing?* | "Your last saved moment, at 10:25 AM: preparing to leave." · 1 source: a saved moment |
| *Where are my keys?* | "Last recorded: your keys on the kitchen counter at 10:18 AM." · 2 sources: the saved moment and the object observation |
| *Who is Sarah?* | "Sarah is your daughter." · 1 source: the caregiver's people list |
| *What am I doing today?* | "Sarah visits at 3:30 PM. Dinner is at 6:00 PM." · 2 sources: today's schedule |
| *What was I doing at 10 AM?* | "Saved at 10:00 AM: making tea." · 1 source; an hour with no saved moment is answered with unknown |
| *Did I take my medicine?* | "I couldn't find matching saved information for that." · 0 sources |

Around that core, seven on-demand **modules** are switched on per person by a caregiver, each labelled by what it really is today (browser, phone sensors, or a simulated device): familiar faces and QR-labelled objects, reminders and alerts, a location tracker and safe place, camera zoom, an activity monitor, calls to loved ones, and a clearly-labelled simulated vitals card.

<p align="center">
  <img src="docs/images/site-phones.webp" alt="Phone app Home and Reminders screens beside a grounded answer card" width="960">
</p>

<p align="center">
  <img src="docs/images/site-wearer.webp" alt="Wearer app in the browser: Ask MemoryCue with suggested questions, language toggle and the answer card" width="960">
</p>

**Surfaces.** `/` product and research overview with the glasses concept you can take apart · `/app` the wearer app in the browser (camera, questions, voice, review-and-save) · `apps/mobile` the Expo phone app (Home, Reminders, Memories, plus See, Call and Safe) · `/experience` a first-person 3D morning through the glasses · `/caregiver` the caregiver portal · `/demo` development tools.

<p align="center">
  <img src="docs/images/site-experience.webp" alt="First-person 3D experience: a kitchen scene with the glasses panel offering to save 'Making tea'" width="960">
</p>

<p align="center">
  <img src="docs/images/site-teardown.webp" alt="'Inside MemoryCue': the glasses concept taken apart on scroll, with camera, lenses and temple electronics" width="960"><br>
  <sub>Illustrative hardware concept · software prototype today.</sub>
</p>

## 3. Method

### 3.1 Perception

A **CaptureSource** abstraction turns a browser webcam, a phone camera, an uploaded photo, a QR scan or a motion-sensor window into the same kind of record, so a glasses client later needs no changes behind it. A multimodal vision model (Gemini, optional) describes the capture (scene, activity, objects with locations and confidences); the description is normalised, low-confidence objects are dropped, and the result is stored as an **Observation** with its source, time and place. Without a provider, the prototype still works from the person's own review.

Two perception features are deliberately narrow. **Known-person recognition** is opt-in per caregiver: a reference photo is reduced locally (dlib ResNet, CPU) to a 128-d embedding; a match must beat a threshold and a margin over the runner-up or the answer is "I couldn't match this person to an enrolled face". There is no gallery of strangers, no internet lookup, no continuous scanning. **Object labels** are printed QR codes encoding an opaque token, so "What is this?" answers with the caregiver's name for the object and its last recorded sighting, not a vision guess.

### 3.2 Layered memory

```text
Capture ─► Observation ─► Event ─► Episode
                 │           │
                 └── caregiver review / correction ──► Memory  (the only layer the wearer hears)
```

Observations are raw and expire if nobody reviews them. **Events** interpret them (a person seen, a location change, an activity). **Episodes** group events into a short titled span of the day. A **Memory** exists only when a person saved or confirmed it; corrections keep their history and the corrected text flows through to answers. Every wearer-facing answer lists the records behind it with a readable label, the stored detail and the time; when nothing matches, the answer shows no sources and says so. Details and the Postgres/SQLite model are in [docs/MEMORY_ARCHITECTURE.md](docs/MEMORY_ARCHITECTURE.md).

### 3.3 Activity events

The Observation → Event step used to rely on hand-picked cue words ("eggs", "pan", "stove"…) with a minimum count. We replaced the centre of it with a learned scorer. Each observation in a short window contributes the verbs and nouns in its description, activity and detected objects (a small synonym list maps mug → cup, kettle → water, skillet → pan). A logistic-regression model over a binary bag of 42 tokens scores ten everyday kitchen activities; it abstains unless the top activity reaches 0.6 probability and at least two distinct things were seen. When it abstains, the cue rules still cover what it was not trained on (getting ready to leave). The resulting event is labelled `model:<activity>` with its confidence capped at 0.9, so the caregiver can see where it came from. Training data are the text labels of **Breakfast Actions** (no video); the code is in [`research/events`](research/events).

### 3.4 Question understanding

A question first has to be understood before anything is retrieved: is it about an object's location, a recent activity, an activity at a clock time, today so far, the schedule, a person, or none of these? The original keyword rules misread ordinary rewordings, especially in Arabic. We wrote 476 paraphrase templates across the seven intents (603 English and 216 Arabic questions once object, person and time slots are filled; the out-of-scope class covers advice, the future, medication checks, other people's belongings, clinical questions and chit-chat) and trained tf-idf character and word n-grams into multinomial logistic regression. The weights are exported to plain JSON and run in plain Python inside the API (no scikit-learn at runtime; parity is tested to 1e-4). Deterministic **vetoes** sit on top: advice/future wording and yes/no checks are never recall, activity questions must be about the wearer, and clock times are parsed by rules. Below 0.5 confidence the question is unknown. The classifier never writes an answer; it only chooses which of the wearer's records to look in. Code: [`research/retrieval`](research/retrieval).

### 3.5 Motion on the phone

Module 5 (activity monitoring) runs a classifier on the phone's accelerometer: 2.56 s windows, 35 hand-designed features (magnitude statistics, band energies, vertical/horizontal split, autocorrelation), logistic regression with four classes: still, walking, stairs, vigorous movement. It was trained on **MotionSense** and **UCI HAR** (54 subjects) and exported to JSON for the Expo app. It is labelled in the product as activity monitoring, not fall detection. Code: [`research/motion`](research/motion).

### 3.6 Grounded retrieval and abstention

Given an intent, retrieval looks only inside the current wearer's records (scoped by identity headers on every request): saved memories, object observations, caregiver-entered people and schedule, episodes. Answers are template sentences built from those records, in English or Arabic, never free generation; the Arabic path translates known saved terms rather than mixing languages. Spoken clock times ("ten fifteen", "half past nine") are resolved deterministically. If no record supports the intent, the answer is an explicit "I don't know" with zero sources. Voice in and out use the browser's speech APIs; MemoryCue never stores audio.

## 4. Results

All numbers below are reproducible from the `research/` folders; the full report with ablations and threshold sweeps is [docs/EVALUATION.md](docs/EVALUATION.md).

### 4.1 Question understanding

**Held-out intent accuracy**, 819 questions, 5-fold grouped by paraphrase template so every test question uses wording the model never saw:

| | accuracy | balanced acc. | macro F1 | known question → wrong intent | known question refused | out-of-scope question given an intent |
|---|---|---|---|---|---|---|
| hand rules (before) | 0.593 | 0.560 | 0.587 | 7.3 % | 36.4 % | 31.3 % |
| learned model | 0.862 | 0.861 | 0.867 | 1.0 % | 9.3 % | 24.8 % |
| **shipped: learned + vetoes** | **0.854** | **0.849** | **0.855** | 2.6 % | 10.1 % | 20.7 % |

<p align="center">
  <img src="docs/images/intent-recall.png" alt="Per-intent recall, hand rules vs the shipped learned model" width="820">
</p>

The gains are largest where the rules failed most: person questions 0.26 → 0.85, schedule 0.44 → 0.81, today's recall 0.35 → 0.77. English 0.61 → 0.88, Arabic 0.54 → 0.78.

**End to end.** The 20 evaluation scenarios are asked against the seeded demo and then re-asked through every same-intent template (1,187 paraphrases):

| | expected sources cited | abstains exactly when it should | paraphrases answered with the same sources | known paraphrases refused | paraphrases citing other sources | out-of-scope paraphrases answered |
|---|---|---|---|---|---|---|
| hand rules | 20/20 | 20/20 | 78.1 % | 12.4 % | 1.5 % | 8.0 % |
| **shipped** | 20/20 | 20/20 | **98.5 %** | 1.5 % | **0.0 %** | **0.0 %** |

The out-of-scope intents the classifier still assigns (20.7 % above) do not become answers: retrieval only answers from the wearer's own records, so "where is the nearest hospital" resolves to nothing and is refused.

### 4.2 Activity events

Breakfast Actions, 1,712 recordings of 52 people, the dataset's four participant splits (nobody in both train and test). A sample is the set of verbs and nouns seen in the first part of a recording:

| portion of the activity seen | rules: correct | rules: silent | rules: wrong when it spoke | learned: correct | learned: silent | learned: wrong when it spoke |
|---|---|---|---|---|---|---|
| first 25 % | 0.463 | 53.0 % | 1.4 % | **0.902** | 5.3 % | 4.8 % |
| first 50 % | 0.714 | 28.6 % | 0.0 % | **0.990** | 0.6 % | 0.4 % |
| first 75 % | 0.855 | 14.5 % | 0.0 % | **0.999** | 0.1 % | 0.1 % |
| whole | 0.894 | 10.6 % | 0.0 % | **0.999** | 0.1 % | 0.0 % |

<p align="center">
  <img src="docs/images/activity-early-recognition.png" alt="Early recognition: accuracy and abstention vs portion of activity seen" width="820">
</p>

The learned scorer names the activity from a quarter of it in 90 % of recordings where the rules stay silent half the time. The price is 4.8 % wrong early calls, which is why the event carries its confidence and, like every inferred event, is never spoken to the wearer until a caregiver has reviewed it.

### 4.3 Motion classifier

| experiment | balanced accuracy | macro F1 | windows |
|---|---|---|---|
| MotionSense, leave-subjects-out | **0.933** | 0.931 | 21,539 |
| train MotionSense (trouser pocket) → test UCI HAR (waist) | 0.792 | 0.794 | 10,299 |
| train UCI HAR → test MotionSense | 0.749 | 0.749 | 19,514 |
| both datasets, leave-subjects-out (shipped) | 0.927 | 0.923 | 31,838 |

<p align="center">
  <img src="docs/images/motion-confusion.png" alt="Confusion matrix of the shipped motion classifier" width="520">
</p>

The cross-dataset rows are the honest estimate for a phone carried somewhere new; stairs versus walking is where it degrades. Vigorous movement is absent from UCI HAR and so cannot be transferred.

### 4.4 System tests

451 API tests (pytest) and 60 browser tests (Playwright) run deterministically against seeded data, including a 20-scenario question rubric with adversarial cases (ambiguous hours, other people's belongings, unrelated past-tense questions) that must abstain.

## 5. Caregiver loop and safety design

<p align="center">
  <img src="docs/images/site-caregiver.webp" alt="Caregiver setup page with Profile, Glasses modules, People, Important objects, Schedule, Saved moments and Notes tabs" width="960">
</p>

A caregiver sets things up once: the person's preferred name, which modules are on, known people (with optional phone number and opt-in face reference), important objects (with printable QR labels), today's schedule, and notes. They review captured moments, correct them, and see every inferred event with its origin (`reviewed`, `rule:…`, `model:…`) and confidence. The API checks the caregiver–patient link and permission on every call.

Design rules enforced in code and tests:

- The wearer only hears Memories and caregiver-entered facts; unreviewed captures and inferred events never leak into answers, even through derived titles.
- Advice, future, medication and clinical questions are refused regardless of what any model predicts.
- No global face database, no stranger search, no biometric authentication; recognition is only against the people a caregiver enrolled.
- Vitals are simulated and labelled as such on every screen; motion is "activity monitoring", not fall detection.
- Audio is never stored; the speech services are the browser's own.

## 6. Limitations

- **No study with people yet.** No one living with dementia, and no caregiver, has used MemoryCue; nothing here measures whether the answers help. The question paraphrases were written by the developers, not collected from users; hesitant, fragmentary or mixed-language speech is not represented.
- **Label-space evaluation for activities.** The activity scorer is trained and tested on Breakfast Actions' ground-truth action labels, not on the noisier output of a vision model on a glasses capture, and ten kitchen dishes are not daily life.
- **No hardware.** The glasses are a concept; capture is a browser or phone camera. Nothing here is a Meta or other vendor integration.
- **Simulated signals.** Vitals are simulated. The motion model's cross-dataset accuracy (0.75–0.79) is the realistic figure, not 0.93.
- **Vision depends on a provider.** Scene descriptions come from an external multimodal model when configured; we evaluate what the system does with observations, not the vision model itself.
- **Prototype identity.** Demo profiles and caregiver selectors stand in for authentication, consent and audit, which are future work.

## 7. Conclusion and future work

MemoryCue shows that an assistive memory system can put learned components at its centre (understanding the question, recognising the activity, reading the phone's motion) without giving up the one property that matters most for its users: it never says more than it can show. Each learned part was measured against the rules it replaced on held-out or public data before it shipped, and each is wrapped in deterministic limits and a caregiver's review.

Next: (1) a small study with caregivers and people with mild memory impairment, starting with question wording and answer phrasing; (2) evaluating the vision step itself against labelled egocentric scenes (EPIC-KITCHENS, Ego-Exo4D) so the activity scorer can be tested on noisy perception; (3) a learned episode summariser trained on the same labels; (4) a thin glasses client over the existing CaptureSource abstraction when hardware allows.

## 8. Getting started

**Backend** (from `apps/api`):

```bash
cd apps/api
python -m venv .venv && source .venv/bin/activate      # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

`requirements.txt` holds the runtime dependencies alone (serverless-friendly); `requirements-dev.txt` adds the server, test tools and the local face-recognition stack (~100 MB of pretrained dlib models, CPU only; if absent, everything but face enrolment still works).

**Web** (from `apps/web`):

```bash
cd apps/web
npm install
npm run dev
```

Open http://localhost:3000. **Try the demo** or `/app` for the wearer, `/caregiver` for the caregiver portal (Maya is linked to Alex, Sam to Jordan), `/demo` to reset and load the deterministic demo data, `/experience` for the 3D morning. **Phone:** see [apps/mobile/README.md](apps/mobile/README.md) (Expo Go).

**Configuration** is optional; copy `.env.example` to `.env` for `VISION_PROVIDER`/`VISION_MODEL`/`VISION_API_KEY` (photo analysis), `DATABASE_URL` (Postgres instead of SQLite), `MEDIA_STORAGE=database`, `OBSERVATION_RETENTION_HOURS`, the `CUE_*` timings, and the comparison switches `MEMORYCUE_INTENT=rules` and `MEMORYCUE_ACTIVITY=rules`. Hosting on Vercel: [docs/DEPLOY.md](docs/DEPLOY.md).

**Tests and research:**

```bash
cd apps/api && .venv/bin/python -m pytest -q                 # 451 API tests
cd apps/web && npx tsc --noEmit && npm run build && npx playwright test   # typecheck, build, 60 browser tests
cd research/retrieval && python train_intent.py --export && python benchmark_query.py
cd research/events    && python train.py --export            # needs the Breakfast Actions labels
cd research/motion    && python train.py                     # needs MotionSense and UCI HAR
```

## 9. Repository

```text
.
├── apps/
│   ├── api/            FastAPI + SQLAlchemy: memory layers, query, modules, caregiver, vision, face, QR
│   │   └── app/        intent_model.py / activity_model.py run the exported JSON weights in plain Python
│   ├── web/            Next.js: product page (3D glasses concept), /app, /caregiver, /experience, /demo
│   └── mobile/         Expo app for the wearer (Home, Reminders, Memories; See, Call, Safe) with the on-device motion model
├── research/
│   ├── retrieval/      question paraphrases, intent training, end-to-end /api/query benchmark
│   ├── events/         activity scorer trained on Breakfast Actions labels
│   ├── motion/         IMU feature pipeline, cross-dataset evaluation, JSON export
│   └── make_figures.py
├── tests/evaluation/   20-scenario question rubric shared by API tests and the benchmark
├── docs/               MVP.md · EVALUATION.md · MEMORY_ARCHITECTURE.md · architecture.md · DEPLOY.md · RELATED_WORK.md · images/ · history/
└── AGENTS.md           rules for contributors and coding agents
```

Further reading: [MVP definition](docs/MVP.md) · [Architecture](docs/architecture.md) · [Memory architecture](docs/MEMORY_ARCHITECTURE.md) · [Evaluation](docs/EVALUATION.md) · [Deploying](docs/DEPLOY.md) · [Related work and licensing](docs/RELATED_WORK.md).

## 10. Data and model credits

- **Breakfast Actions** (H. Kuehne, A. Arslan, T. Serre, CVPR 2014): action labels only, research use, as redistributed with the MS-TCN release.
- **MotionSense** (M. Malekzadeh et al., 2018) and **UCI HAR** (D. Anguita et al., 2013): accelerometer datasets for the motion classifier.
- **dlib** face-recognition ResNet and landmark models (D. King) for opt-in known-person matching, run locally.
- **Gemini** (optional, bring your own key) for capture descriptions.
- Demo photos are CC0; the glasses are an original concept model. Fonts: Instrument Serif, Inter.

MemoryCue is an experimental assistive-technology prototype. It is not a medical device, not a diagnostic system, and not a replacement for caregivers or clinicians.
