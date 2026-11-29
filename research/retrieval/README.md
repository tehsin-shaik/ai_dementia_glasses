# Question intent and retrieval benchmark

Trains the intent classifier behind `/api/query` and measures the whole Ask step; results are summarised in `docs/EVALUATION.md`.

```bash
pip install -r requirements.txt -r ../../apps/api/requirements.txt
python train_intent.py --export   # 5-fold grouped evaluation vs. the hand rules; exports apps/api/app/intent_model.json
python benchmark_query.py         # end-to-end: fixtures + paraphrases against the seeded demo data, rules vs. learned
```

Files: `questions.json` (paraphrase templates and slot values, the only training data), `train_intent.py`, `benchmark_query.py`, `results/intent_metrics.json`, `results/query_metrics.json`, `results/intent_parity_fixture.json` (checked by `apps/api/tests/test_intent_model.py` so the plain-Python scorer matches scikit-learn).

Add wordings to `questions.json` and re-run `train_intent.py --export` to update the shipped model; the API never needs scikit-learn.
