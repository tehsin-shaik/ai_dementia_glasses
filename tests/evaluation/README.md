# Question rubric

Twenty questions asked against the seeded demo data (Alex is profile `1`, Jordan is profile `2`) and checked deterministically, without an LLM, by `apps/api/tests/test_evaluation.py` and by the research benchmark in [`research/retrieval`](../../research/retrieval/README.md). They are the contract for the "Ask" step: what must be answered from evidence, and what must stay unknown.

| Intent | Scenarios | Examples |
|---|---|---|
| `object_location` | 4 | Where are my keys? · أين مفاتيحي؟ |
| `time_anchored_activity` | 3 | What was I doing at 10 AM? · what did I do at half past ten |
| `person_lookup` | 2 | Who is Sarah? |
| `recent_activity` · `today_recall` · `schedule` | 1 each | What was I doing? · What did I do today? · What am I doing today? |
| `unknown` (must abstain) | 8 | Did I take my medicine? · Where is Sarah's bag? · What did my doctor say? · What happened at 10? |

Each scenario in `scenarios.json` can state:

- `expected_intent`, which must match exactly;
- `expected_sources`, every id of which must appear in the answer's `source_ids`;
- `must_include`, phrases that must appear in the answer (case-insensitive);
- `must_not_claim`, phrases that must not;
- an `unknown` answer must carry no sources and no evidence.

```bash
cd apps/api
.venv/bin/python -m pytest -q tests/test_evaluation.py
```

The seeded moments are stored at 10:00–10:32 AM today, so scenarios assume no newer memories exist. The adversarial cases (an ambiguous hour, someone else's belongings, an unrelated past-tense question, a medication check) are there to keep the answer layer honest as the intent model changes.
