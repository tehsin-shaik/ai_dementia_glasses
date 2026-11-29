"""Train and evaluate the activity classifier; write metrics, plots, and the phone-ready model.

Run:  python train.py            (expects ~/datasets/motionsense and ~/datasets/ucihar; see README)
Out:  results/metrics.json, results/confusion_*.png, ../../apps/mobile/src/lib/motionModel.json
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from datasets import CLASSES, load_motionsense, load_ucihar
from features import FEATURE_NAMES, window_features
from features_v2 import V2_EXTRA, window_features_v2

ALL_FEATURES = [*FEATURE_NAMES, *V2_EXTRA]

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

HERE = Path(__file__).parent
RESULTS = HERE / "results"
EXPORT = HERE.parent.parent / "apps" / "mobile" / "src" / "lib" / "motionModel.json"
SEED = 7


def featurize(windows: np.ndarray, version: int = 2) -> np.ndarray:
    fn = window_features_v2 if version == 2 else window_features
    return np.stack([fn(w) for w in windows])


def models():
    return {
        "logistic": make_pipeline(StandardScaler(), LogisticRegression(max_iter=3000, C=0.5, class_weight="balanced", random_state=SEED)),
        "gradient_boosting": HistGradientBoostingClassifier(max_iter=300, learning_rate=0.06, class_weight="balanced", random_state=SEED),
    }


def score(y_true, y_pred, labels) -> dict:
    return {
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred)), 4),
        "macro_f1": round(float(f1_score(y_true, y_pred, labels=labels, average="macro")), 4),
        "n": int(len(y_true)),
    }


def plot_confusion(y_true, y_pred, labels, title: str, path: Path) -> None:
    cm = confusion_matrix(y_true, y_pred, labels=labels, normalize="true")
    fig, ax = plt.subplots(figsize=(4.6, 4))
    ax.imshow(cm, cmap="Greens", vmin=0, vmax=1)
    ax.set_xticks(range(len(labels)), labels, rotation=30)
    ax.set_yticks(range(len(labels)), labels)
    ax.set_xlabel("predicted")
    ax.set_ylabel("true")
    ax.set_title(title, fontsize=10)
    for i in range(len(labels)):
        for j in range(len(labels)):
            ax.text(j, i, f"{cm[i, j]:.2f}", ha="center", va="center", color="black" if cm[i, j] < 0.6 else "white", fontsize=9)
    fig.tight_layout()
    fig.savefig(path, dpi=160)
    plt.close(fig)


def main() -> None:
    RESULTS.mkdir(exist_ok=True)
    ms_w, ms_y, ms_g = load_motionsense()
    har_w, har_y, har_g = load_ucihar()
    ms_x, har_x = featurize(ms_w), featurize(har_w)
    report: dict = {"features": ALL_FEATURES, "classes": CLASSES, "datasets": {
        "motionsense": {"windows": int(len(ms_y)), "subjects": int(len(set(ms_g))), "per_class": {c: int((ms_y == c).sum()) for c in CLASSES}},
        "ucihar": {"windows": int(len(har_y)), "subjects": int(len(set(har_g))), "per_class": {c: int((har_y == c).sum()) for c in CLASSES}},
    }, "experiments": {}}

    # 1. Subject-wise cross-validation inside MotionSense (4 classes). No subject appears in both folds.
    for name, model in models().items():
        preds = np.empty_like(ms_y)
        for train_idx, test_idx in GroupKFold(n_splits=5).split(ms_x, ms_y, ms_g):
            model.fit(ms_x[train_idx], ms_y[train_idx])
            preds[test_idx] = model.predict(ms_x[test_idx])
        report["experiments"][f"motionsense_subject_cv/{name}"] = score(ms_y, preds, CLASSES)
        plot_confusion(ms_y, preds, CLASSES, f"MotionSense, subject-wise 5-fold, {name}", RESULTS / f"confusion_motionsense_{name}.png")

    # 2. Cross-dataset: train on one phone dataset, test on the other (3 shared classes; jogging windows dropped from training).
    shared = [c for c in CLASSES if c != "vigorous"]
    keep = ms_y != "vigorous"
    for name, model in models().items():
        model.fit(ms_x[keep], ms_y[keep])
        pred = model.predict(har_x)
        report["experiments"][f"train_motionsense_test_ucihar/{name}"] = score(har_y, pred, shared)
        plot_confusion(har_y, pred, shared, f"Train MotionSense → test UCI HAR, {name}", RESULTS / f"confusion_ms_to_har_{name}.png")
        model.fit(har_x, har_y)
        pred = model.predict(ms_x[keep])
        report["experiments"][f"train_ucihar_test_motionsense/{name}"] = score(ms_y[keep], pred, shared)
        plot_confusion(ms_y[keep], pred, shared, f"Train UCI HAR → test MotionSense, {name}", RESULTS / f"confusion_har_to_ms_{name}.png")

    # 3. Phone model: logistic regression on both datasets (4 classes), exported as plain numbers for TypeScript.
    x_all = np.concatenate([ms_x, har_x])
    y_all = np.concatenate([ms_y, har_y])
    g_all = np.concatenate([ms_g, har_g])
    final = models()["logistic"]
    preds = np.empty_like(y_all)
    for train_idx, test_idx in GroupKFold(n_splits=5).split(x_all, y_all, g_all):
        final.fit(x_all[train_idx], y_all[train_idx])
        preds[test_idx] = final.predict(x_all[test_idx])
    report["experiments"]["combined_subject_cv/logistic_exported"] = score(y_all, preds, CLASSES)
    plot_confusion(y_all, preds, CLASSES, "Both datasets, subject-wise 5-fold, exported logistic", RESULTS / "confusion_combined_exported.png")
    final.fit(x_all, y_all)
    scaler: StandardScaler = final.named_steps["standardscaler"]
    clf: LogisticRegression = final.named_steps["logisticregression"]
    EXPORT.write_text(json.dumps({
        "kind": "multinomial_logistic_regression",
        "trained_on": ["MotionSense (Malekzadeh et al. 2018)", "UCI HAR (Anguita et al. 2013)"],
        "window_samples": 128,
        "sample_hz": 50,
        "features": ALL_FEATURES,
        "classes": list(clf.classes_),
        "mean": scaler.mean_.round(6).tolist(),
        "scale": scaler.scale_.round(6).tolist(),
        "coef": clf.coef_.round(6).tolist(),
        "intercept": clf.intercept_.round(6).tolist(),
    }, indent=1) + "\n")
    (RESULTS / "metrics.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report["experiments"], indent=2))


if __name__ == "__main__":
    main()
