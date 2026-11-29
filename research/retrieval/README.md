# Question understanding and retrieval benchmark

The "Ask" step: a learned intent classifier that replaced hand-written keyword rules in `/api/query`, and an end-to-end benchmark that checks the whole path from a question to the evidence it cites. Results are summarised in [docs/EVALUATION.md](../../docs/EVALUATION.md).

<p align="center"><img src="../../docs/images/intent-recall.png" alt="Per-intent recall, hand rules versus the shipped learned classifier" width="760"></p>

## What is here

| File | Role |
|---|---|
| `questions.json` | 476 paraphrase templates with slot values (objects, people, times), English and Arabic, seven intents; the only training data, written for this project |
| `train_intent.py` | 5-fold evaluation **grouped by template** against the hand rules; `--export` writes `apps/api/app/intent_model.json` |
| `benchmark_query.py` | asks the 20 fixture scenarios and 1,187 paraphrases against the seeded demo data, rules vs. learned, and reports cited sources, abstention and wrong-source rates |
| `results/intent_metrics.json` · `results/query_metrics.json` | the numbers behind the tables |
| `results/intent_parity_fixture.json` | 91 questions with scikit-learn probabilities; `apps/api/tests/test_intent_model.py` checks the plain-Python scorer matches to 1e-4 |

## Headline numbers

| | hand rules | shipped (learned + vetoes) |
|---|---|---|
| held-out intent accuracy, 819 paraphrases | 0.593 | 0.854 |
| known question refused | 36.4 % | 10.1 % |
| end to end: paraphrases answered with the same sources | 78.1 % | 98.5 % |
| end to end: out-of-scope paraphrases that got an answer | 8.0 % | 0.0 % |

The model is tf-idf (character 2–4-grams and word 1–2-grams) into multinomial logistic regression; below 0.5 probability it says unknown. Deterministic vetoes stay in front of it: advice and future wording, yes/no checks, activity questions that are not about the wearer, and clock times are still handled by rules. `MEMORYCUE_INTENT=rules` restores the old classifier for comparison.

## Reproduce

```bash
cd research/retrieval
pip install -r requirements.txt -r ../../apps/api/requirements.txt
python train_intent.py --export
python benchmark_query.py
```

**Limits.** The paraphrases were written by the developers, not collected from people living with dementia or caregivers; nothing here measures whether the answers help.
