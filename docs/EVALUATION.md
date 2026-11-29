# Evaluation

Numbers behind the parts of MemoryCue that learn from data. Everything here is reproducible from `research/`; nothing here is a clinical claim.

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

- Within one dataset, split by subject, the shipped model reaches 0.93 balanced accuracy. *Still* and *vigorous* are near-perfect; the remaining confusion is *walking* vs *stairs* (`docs/images/motion-confusion.png`).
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
