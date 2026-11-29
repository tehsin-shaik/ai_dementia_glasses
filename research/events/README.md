# Activity-event scorer

The Observation → Event step: a learned scorer that names an everyday activity from the objects and actions seen across a few captures, replacing hand-picked cue words in `apps/api/app/event_service.py`. Results are summarised in [docs/EVALUATION.md](../../docs/EVALUATION.md).

<p align="center"><img src="../../docs/images/activity-early-recognition.png" alt="Accuracy and abstention against the portion of the activity seen, rules versus learned" width="760"></p>

## Data

Breakfast Actions (Kuehne, Arslan and Serre, CVPR 2014): 1,712 recordings of 52 people preparing ten breakfast dishes, annotated with 48 fine-grained actions such as "take bowl" and "pour milk". **Only the text labels are used, never video.** Each action is split into a verb and its nouns, which is the shape of what a vision model reports about a capture. Point `BREAKFAST_ROOT` at the `groundTruth/`, `splits/` and `mapping.txt` files (as redistributed with the MS-TCN action-segmentation release; default `~/datasets/breakfast`).

## What is here

| File | Role |
|---|---|
| `datasets.py` | reads the label files, collapses repeated frames into segments, splits verbs and nouns |
| `train.py` | logistic regression on a binary bag of verb/noun tokens, evaluated on the four official participant splits at 25 / 50 / 75 / 100 % of each recording, against the cue-word rules; `--export` writes `apps/api/app/activity_model.json` (5 KB) |
| `results/metrics.json` | the numbers behind the table |
| `results/parity_fixture.json` | 43 windows with scikit-learn probabilities; `apps/api/tests/test_activity_model.py` checks the plain-Python scorer matches to 1e-4 |

## Headline numbers (held out by participant)

| portion of the activity seen | rules accuracy (abstained) | learned accuracy (abstained) |
|---|---|---|
| first 25 % | 0.46 (53 %) | 0.90 (5 %) |
| first 50 % | 0.71 (29 %) | 0.99 (0.6 %) |
| whole recording | 0.89 (11 %) | 0.999 (0.1 %) |

In the product the scorer abstains below 0.6 probability or fewer than two distinct seen things; a named event carries its confidence (capped at 0.9), is labelled `model:<activity>` for caregiver review, and is never spoken to the wearer before review. `MEMORYCUE_ACTIVITY=rules` disables it for comparison.

## Reproduce

```bash
cd research/events
pip install -r requirements.txt
BREAKFAST_ROOT=/path/to/breakfast python train.py --export
```

**Limits.** The scorer sees ground-truth action labels, not the noisier output of a vision model on a glasses capture; ten kitchen dishes by healthy adults are not daily life.
