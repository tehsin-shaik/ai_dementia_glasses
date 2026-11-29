# Evaluation

Numbers behind the parts of MemoryCue that learn from data. Everything here is reproducible from `research/`; nothing here is a clinical claim.

| Component | Replaces | Data | Headline | Section |
|---|---|---|---|---|
| Question intent | keyword rules | 819 held-out paraphrases, EN + AR | accuracy 0.59 → 0.85; unsafe out-of-scope answers 8 % → 0 % end to end | [Question intent](#question-intent-ask-apiquery) |
| Activity events | cue-word rules | Breakfast Actions labels, 52 unseen people | from 25 % of an activity: 0.46 → 0.90 | [Activity events](#activity-events-observation--event) |
| Motion classifier | none (new) | MotionSense + UCI HAR, 54 subjects | 0.93 within dataset, 0.75–0.79 across placements | [Activity classifier](#activity-classifier-module-5-phone-motion-sensors) |

Figures are produced by `research/make_figures.py` from the JSON results in each `research/*/results/` folder.

## Activity classifier (module 5, phone motion sensors)

**Question.** Can a small model on a phone's accelerometer tell everyday movement apart well enough to drive the Safe screen's activity reading honestly, and does it survive a change of where the phone is worn?

**Data.** Two public phone-accelerometer datasets, both 50 Hz, total acceleration in g, cut into 128-sample (2.56 s) windows with 50 % overlap:

| Dataset | Phone position | Subjects | Windows | still | walking | stairs | vigorous |
|---|---|---|---|---|---|---|---|
| MotionSense (Malekzadeh et al., 2018) | front trouser pocket | 24 | 21,539 | 9,937 | 5,275 | 4,302 | 2,025 |
| UCI HAR (Anguita et al., 2013) | waist | 30 | 10,299 | 5,627 | 1,722 | 2,950 | 0 |

Labels are collapsed to four classes a wearer can understand: **still** (sitting, standing, lying), **walking**, **stairs** (up or down) and **vigorous** (jogging; MotionSense only).

**Features.** Two sets were compared. *v1* (14 features): statistics of the acceleration magnitude (mean, spread, range, zero crossings, dominant frequency, two frequency bands, per-axis spread, jerk). *v2* (35 features): v1 plus a split of each window along its own gravity direction into a vertical and a horizontal component, six finer frequency bands, the autocorrelation peak and lag (step rhythm), skew, kurtosis and percentiles. Estimating gravity from the window itself is what makes v2 independent of how the phone sits in a pocket or on a belt. The same arithmetic runs in TypeScript on the phone (`apps/mobile/src/lib/motionModel.ts`); a fixture check confirms Python and TypeScript agree on every feature and label.

**Models.** Multinomial logistic regression (exported to the phone as plain numbers), gradient boosting, extra-trees and a small MLP. Splits are always by subject, so no person appears in both train and test.

**Feature ablation (balanced accuracy, v1 → v2).**

| Model | Within MotionSense | Pocket → waist | Waist → pocket | Both combined |
|---|---|---|---|---|
| logistic | 0.873 → **0.934** | 0.555 → **0.792** | 0.684 → **0.749** | 0.853 → **0.927** |
| hgb | 0.847 → **0.930** | 0.651 → **0.709** | 0.655 → **0.688** | 0.873 → **0.941** |
| extratrees | 0.847 → **0.908** | 0.608 → **0.682** | 0.649 → **0.658** | 0.873 → **0.921** |
| mlp | 0.840 → **0.926** | 0.612 → **0.721** | 0.664 → **0.730** | 0.872 → **0.929** |

The gravity-split features help every model, and most of all across placements (+0.07 to +0.24). Logistic regression ends up best across placements and within a hair of the tree models elsewhere, so it is the one shipped.

**Shipped model (v2 features, logistic regression).**

| Experiment | Model | Balanced accuracy | Macro F1 | Test windows |
|---|---|---|---|---|
| motionsense subject cv | logistic | 0.933 | 0.931 | 21,539 |
| motionsense subject cv | gradient boosting | 0.928 | 0.923 | 21,539 |
| train motionsense test ucihar | logistic | 0.792 | 0.793 | 10,299 |
| train ucihar test motionsense | logistic | 0.749 | 0.749 | 19,514 |
| train motionsense test ucihar | gradient boosting | 0.706 | 0.686 | 10,299 |
| train ucihar test motionsense | gradient boosting | 0.675 | 0.597 | 19,514 |
| combined subject cv | logistic exported | 0.927 | 0.923 | 31,838 |

**Reading the numbers.**

<p align="center"><img src="images/motion-confusion.png" alt="Confusion matrix of the shipped motion model, subject-wise on both datasets" width="520"></p>

- Within one dataset, split by subject, the shipped model reaches 0.93 balanced accuracy. *Still* and *vigorous* are near-perfect; the remaining confusion is *walking* vs *stairs* (figure above).
- Across placements accuracy is 0.75–0.79: good enough to describe movement in words, not good enough for anything safety-critical. This is why the app says **"activity reading"** and never "fall detected".
- The exported phone model is the logistic regression trained on both datasets together (0.927 balanced accuracy, subject-wise). It is tiny (35 × 4 weights), runs every 1.3 s on the phone, and is used only to name the movement.

**What this does not show.** No fall data was used (the open fall sets SisFall and MobiAct were not reachable at training time; FARSEEING needs an access agreement), so the "sudden movement" note in the app remains a threshold rule, not a learned detector. None of the subjects are older adults or people living with dementia. The glasses themselves would carry a head-mounted IMU, a third placement, so the next step is to validate on Project Aria IMU streams (Aria Everyday Activities, Ego-Exo4D) once the licence is granted.

**Reproduce.**

```bash
cd research/motion
pip install -r requirements.txt
# download MotionSense and UCI HAR into ~/datasets (commands in research/motion/README.md)
python experiments.py   # feature/model comparison → results/experiments.json
python train.py         # shipped model → results/metrics.json, apps/mobile/src/lib/motionModel.json
```

## Question intent (Ask: `/api/query`)

**Question.** Before MemoryCue can retrieve anything it has to decide what kind of question it was asked (where is an object, what was I doing, who is someone, my schedule, today's recall, or out of scope). Hand-written keyword rules did this; how often do they misread ordinary rewordings, and does a small learned classifier do better without answering questions it should refuse?

**Data.** `research/retrieval/questions.json`: 476 paraphrase templates written for this project (no user data), 603 English and 216 Arabic questions after filling object, person and time slots, labelled with the seven intents. The out-of-scope class covers advice, the future, medication checks, other people's belongings, clinical questions and chit-chat. Evaluation is 5-fold **grouped by template**, so a model is always scored on wording it never saw.

**Model.** tf-idf over character 2–4-grams (within words) and word 1–2-grams, digits collapsed, into multinomial logistic regression; top class below 0.5 probability is "unknown". The trained weights are exported to `apps/api/app/intent_model.json` and run in plain Python (`apps/api/app/intent_model.py`, parity with scikit-learn checked to 1e-4 on 91 questions). The shipped classifier keeps deterministic vetoes on top: advice/future wording and yes/no checks are never recall, the activity intents must be about the wearer, and clock times are still parsed by rules.

**Held-out intent accuracy (819 questions).**

| | accuracy | balanced accuracy | macro F1 | known question → wrong intent | known question refused | out-of-scope question given an intent |
|---|---|---|---|---|---|---|
| hand rules (before) | 0.593 | 0.560 | 0.587 | 7.3 % | 36.4 % | 31.3 % |
| learned model | 0.862 | 0.861 | 0.867 | 1.0 % | 9.3 % | 24.8 % |
| **shipped: learned + vetoes** | 0.854 | 0.849 | 0.855 | 2.6 % | 10.1 % | 20.7 % |

<p align="center"><img src="images/intent-recall.png" alt="Per-intent recall, hand rules versus the shipped learned classifier" width="760"></p>

Per intent, the recall the rules missed most is where the model helps most: person questions 0.26 → 0.85, schedule 0.44 → 0.81, today's recall 0.35 → 0.77, time-anchored activity 0.58 → 0.88. English 0.61 → 0.88 and Arabic 0.54 → 0.78 accuracy.

**End to end (`research/retrieval/benchmark_query.py`).** The 20 fixture scenarios in `tests/evaluation/scenarios.json` are asked against the seeded demo data, then re-asked through every same-intent template with the scenario's own object, person or time (1,187 paraphrases).

| | expected sources cited (20 scenarios) | abstains exactly when it should | paraphrases answered with the same sources | paraphrases of a known question refused | paraphrases citing other sources | paraphrases of an out-of-scope question answered |
|---|---|---|---|---|---|---|
| hand rules | 20/20 | 20/20 | 78.1 % | 12.4 % | 1.5 % | 8.0 % |
| **shipped** | 20/20 | 20/20 | 98.5 % | 1.5 % | 0.0 % | 0.0 % |

The out-of-scope intents the model still assigns (20.7 % above) do not turn into answers: the retrieval layer only answers from the wearer's own stored objects, people, memories and schedule, so "where is the nearest hospital" or "who is the president" resolve to nothing and are refused. The end-to-end paraphrases use the same templates the shipped model was trained on, so the held-out table is the honest estimate of understanding new wording; the end-to-end table shows that understanding carries through to the right evidence.

**What this does not show.** The paraphrases were written by the developers, not collected from people living with dementia or their caregivers, and cover a 5-scenario demo household; hesitant, fragmentary or mixed-language speech is not represented. Nothing here measures whether the answers help.

**Reproduce.**

```bash
cd research/retrieval
pip install -r requirements.txt            # plus the API's requirements
python train_intent.py --export            # results/intent_metrics.json, apps/api/app/intent_model.json
python benchmark_query.py                  # results/query_metrics.json
```

## Activity events (Observation → Event)

**Question.** When a few captures in a row show a bowl, cereal and milk, the memory layer should record one activity event ("Preparing cereal") rather than a list of objects. Rules did this with hand-picked cue words and a minimum count. Can a learned scorer name everyday activities earlier and more often, without naming them when the evidence is thin?

**Data.** Breakfast Actions (Kuehne et al., 2014): 1,712 recordings of 52 people preparing ten breakfast dishes, annotated with 48 fine-grained actions ("take bowl", "pour milk"). Only the text labels are used, never video. Each action is split into a verb and the nouns it names, which is the shape of what a vision model reports about a capture (objects, and what is being done with them). A sample is the set of verbs and nouns seen in the first 25 %, 50 %, 75 % or 100 % of a recording. Splits are the dataset's four official participant splits, so nobody is in both train and test.

**Model.** Logistic regression on a binary bag of 42 verb/noun tokens; the top activity must reach 0.6 probability and at least two distinct tokens must be present, otherwise the scorer abstains. The baseline is the cue-word rule style used in `apps/api/app/event_service.py`: two matching cues from the activity's list, and a unique best match. Weights are exported to `apps/api/app/activity_model.json` (5 KB) and run in plain Python (`apps/api/app/activity_model.py`, parity with scikit-learn checked to 1e-4 on 43 windows).

**Held-out results (1,712 recordings, participant splits).**

| portion of the activity seen | rules: accuracy | rules: abstained | rules: wrong when it answered | learned: accuracy | learned: abstained | learned: wrong when it answered |
|---|---|---|---|---|---|---|
| first 25 % | 0.463 | 53.0 % | 1.4 % | 0.902 | 5.3 % | 4.8 % |
| first 50 % | 0.714 | 28.6 % | 0.0 % | 0.990 | 0.6 % | 0.4 % |
| first 75 % | 0.855 | 14.5 % | 0.0 % | 0.999 | 0.1 % | 0.1 % |
| whole recording | 0.894 | 10.6 % | 0.0 % | 0.999 | 0.1 % | 0.0 % |

<p align="center"><img src="images/activity-early-recognition.png" alt="Accuracy and abstention against the portion of the activity seen, rules versus learned" width="760"></p>

The learned scorer recognises the activity from a quarter of it in 90 % of recordings where the rules stay silent half the time; by the midpoint it is right 99 % of the time. The cost is 4.8 % wrong early answers, which is why the shipped event carries the model's confidence (capped at 0.9), is labelled `model:<activity>` in the caregiver review, and, like every inferred event, is never spoken to the wearer until a caregiver has reviewed it.

**In the product.** `activity_events` asks the learned scorer first over the current observation window (descriptions, activities and detected object names, mapped through a short synonym list such as mug → cup, kettle → water). When it abstains, the cue-word rules still cover what it was not trained on (getting ready to leave, generic food preparation). `MEMORYCUE_ACTIVITY=rules` disables the scorer for comparison.

**What this does not show.** Breakfast Actions is a kitchen dataset of healthy adults filmed from fixed cameras, and the scorer sees its ground-truth action labels, not the noisier output of a vision model on a glasses capture; ten dishes is not daily life. The numbers measure how well a bag of seen objects and verbs identifies an activity, which is the step the rules were doing, not how well the vision layer sees those objects.

**Reproduce.**

```bash
cd research/events
pip install -r requirements.txt
BREAKFAST_ROOT=/path/to/breakfast python train.py --export   # results/metrics.json, apps/api/app/activity_model.json
```
