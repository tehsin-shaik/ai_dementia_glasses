# MemoryCue API

FastAPI + SQLAlchemy service behind every MemoryCue surface. It stores what was seen as layered memory, answers questions only from what a caregiver has reviewed, and runs the two learned models (question intent, activity events) in plain Python from exported JSON weights.

<p align="center"><img src="../../docs/images/architecture.svg" alt="Capture → Observation → Event → Episode → Memory; Ask → Understand → Retrieve → Answer or abstain" width="900"></p>

## Run it

```bash
cd apps/api
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt        # runtime + server + tests (+ local face stack, optional)
uvicorn app.main:app --reload              # http://localhost:8000, SQLite file memorycue.db
curl -X POST localhost:8000/api/demo/seed  # Alex (1) and Jordan (2) with a seeded morning
```

Configuration is optional; see [`.env.example`](../../.env.example): `VISION_PROVIDER` / `VISION_MODEL` / `VISION_API_KEY` for photo analysis (OpenAI or Gemini), `DATABASE_URL` for Postgres, `MEDIA_STORAGE=database`, `OBSERVATION_RETENTION_HOURS`, the `CUE_*` timings, `ALLOWED_ORIGINS` for a web client on another origin, and the comparison switches `MEMORYCUE_INTENT=rules` / `MEMORYCUE_ACTIVITY=rules`.

## Identity

Two development headers, never mixed: `X-MemoryCue-User-Id` selects the wearer for personal routes; `X-MemoryCue-Caregiver-Id` selects a caregiver for `/api/caregiver/*`, which checks an explicit caregiver–patient link and its permission. They are a development boundary, not authentication.

## Routes

| Area | Routes | Notes |
|---|---|---|
| Ask | `POST /api/query` | learned intent + deterministic vetoes → retrieval → one sentence with `source_ids` and `evidence`, or the unknown answer with none |
| Wearer context | `GET /api/schedule`, `/api/contacts`, `/api/people`, `/api/modules`, `/api/cues`, `POST /api/cues/present`, `/api/cues/{id}/dismiss` | schedule, people with and without phone numbers, caregiver module switches, conservative proactive cues |
| Memory | `POST /api/observations`, `POST /api/memories`, `GET /api/memories`, `/api/rewind`, `/api/observations`, `/api/events`, `/api/episodes`, `POST /api/episodes/consolidate`, `GET /api/media/{file}` | source-agnostic capture, reviewed save, listings per layer, recap, owner-checked media |
| Perception | `POST /api/vision/analyze`, `/api/face/recognize`, `/api/objects/scan` | stateless photo analysis; one-frame match against enrolled people; QR object labels |
| Caregiver | `/api/caregiver/patients/{id}/profile|people|objects|schedule|notes|modules|…` | portal CRUD, face enrolment, corrections with history |
| Ops | `GET /api/health`, `POST /api/demo/seed` | |

Full request/response models: `app/schemas.py`; the layered-memory contract: [docs/MEMORY_ARCHITECTURE.md](../../docs/MEMORY_ARCHITECTURE.md).

## Where things live

| File | Role |
|---|---|
| `app/query_service.py` · `app/intent_model.py` + `.json` · `app/retrieval_service.py` · `app/spoken_time.py` | the Ask step |
| `app/observation_service.py` · `app/event_service.py` · `app/activity_model.py` + `.json` · `app/episode_service.py` · `app/memory_service.py` | the memory layers |
| `app/cues/` · `app/face/` · `app/vision/` · `app/object_labels.py` | cues, face, vision, QR |
| `app/caregiver.py` · `app/authorization.py` · `app/identity.py` · `app/correction_service.py` | caregiver portal |
| `app/models.py` · `app/database.py` · `app/migrations.py` · `app/media_storage.py` · `app/retention_service.py` | storage |
| `app/seed.py` · `app/runtime.py` | demo data and startup |

## Tests

```bash
.venv/bin/python -m pytest -q          # 451 tests, SQLite, no network
MEMORYCUE_TEST_POSTGRES_URL=postgresql://… .venv/bin/python -m pytest -q tests/test_memory_architecture_postgres.py
```

`tests/test_evaluation.py` runs the 20-scenario question rubric in [`tests/evaluation`](../../tests/evaluation/README.md); `tests/test_intent_model.py` and `tests/test_activity_model.py` check the plain-Python scorers against scikit-learn fixtures and the behaviour of each learned step.
