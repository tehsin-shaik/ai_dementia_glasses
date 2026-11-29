# Phone motion classifier

The activity model behind the phone app's Safe screen: a small logistic regression over accelerometer windows that names the movement (still, walking, stairs, vigorous) and is evaluated across two phone placements. Results are summarised in [docs/EVALUATION.md](../../docs/EVALUATION.md). It is **not** fall detection.

<p align="center"><img src="../../docs/images/motion-confusion.png" alt="Confusion matrix of the shipped model, subject-wise on both datasets" width="520"></p>

## Data

| Dataset | Phone position | Subjects | Windows |
|---|---|---|---|
| MotionSense (Malekzadeh et al., 2018) | front trouser pocket | 24 | 21,539 |
| UCI HAR (Anguita et al., 2013) | waist | 30 | 10,299 |

Both are 50 Hz total acceleration cut into 128-sample (2.56 s) windows with 50 % overlap; splits are always by subject.

```bash
mkdir -p ~/datasets && cd ~/datasets
curl -L -o motionsense.zip https://github.com/mmalekzadeh/motion-sense/archive/refs/heads/master.zip && unzip -q motionsense.zip -d motionsense
(cd motionsense/motion-sense-master/data && unzip -q A_DeviceMotion_data.zip)
curl -L -o ucihar.zip "https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip" && unzip -q ucihar.zip -d ucihar
(cd ucihar && unzip -q "UCI HAR Dataset.zip")
```

## What is here

| File | Role |
|---|---|
| `datasets.py` | loaders that bring both datasets to the same window shape and the four shared classes |
| `features.py` (v1, 14) · `features_v2.py` (v2, 35) | magnitude statistics, frequency bands, and in v2 a split along the window's own gravity direction, autocorrelation (step rhythm), skew, kurtosis, percentiles |
| `experiments.py` | feature × model comparison (logistic, gradient boosting, extra-trees, MLP) → `results/experiments.json` |
| `train.py` | the shipped model → `results/metrics.json`, confusion figures, `apps/mobile/src/lib/motionModel.json` |
| `test_features.py` · `results/parity_fixture.json` | the TypeScript port (`apps/mobile/src/lib/motionModel.ts`) must agree with Python on every feature and label |

## Headline numbers (balanced accuracy, shipped v2 features + logistic regression)

| Experiment | Balanced accuracy |
|---|---|
| within MotionSense, leave-subjects-out | 0.933 |
| trained on pocket, tested on waist (UCI HAR) | 0.792 |
| trained on waist, tested on pocket | 0.749 |
| both datasets, leave-subjects-out (the exported model) | 0.927 |

The gravity-split features are what carry the model across placements (+0.07 to +0.24 over v1). Across placements the model is good enough to describe movement in words, not for anything safety-critical, which is why the app says "activity reading".

## Reproduce

```bash
cd research/motion
pip install -r requirements.txt
python experiments.py
python train.py
```

**Limits.** No fall data; no older adults or people living with dementia among the subjects; a head-mounted IMU (the glasses) is a third placement not yet tested.
