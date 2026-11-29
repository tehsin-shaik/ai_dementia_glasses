"""Compare feature sets and models on the same subject-wise and cross-placement splits."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score
from sklearn.model_selection import GroupKFold
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from datasets import CLASSES, load_motionsense, load_ucihar
from features import window_features
from features_v2 import window_features_v2

SEED = 7
HERE = Path(__file__).parent


def models():
    return {
        "logistic": make_pipeline(StandardScaler(), LogisticRegression(max_iter=3000, C=0.5, class_weight="balanced", random_state=SEED)),
        "hgb": HistGradientBoostingClassifier(max_iter=400, learning_rate=0.05, max_leaf_nodes=15, l2_regularization=1.0, class_weight="balanced", random_state=SEED),
        "extratrees": ExtraTreesClassifier(n_estimators=400, min_samples_leaf=3, class_weight="balanced", n_jobs=-1, random_state=SEED),
        "mlp": make_pipeline(StandardScaler(), MLPClassifier(hidden_layer_sizes=(64, 32), alpha=1e-3, max_iter=400, early_stopping=True, random_state=SEED)),
    }


def evaluate(ms_x, ms_y, ms_g, har_x, har_y, har_g) -> dict:
    out = {}
    shared_mask = ms_y != CLASSES.index("vigorous")
    x_all = np.concatenate([ms_x, har_x]); y_all = np.concatenate([ms_y, har_y]); g_all = np.concatenate([ms_g, har_g])
    for name, model in models().items():
        preds = np.empty_like(ms_y)
        for tr, te in GroupKFold(5).split(ms_x, ms_y, ms_g):
            model.fit(ms_x[tr], ms_y[tr]); preds[te] = model.predict(ms_x[te])
        within = balanced_accuracy_score(ms_y, preds)
        model.fit(ms_x[shared_mask], ms_y[shared_mask]); ms2har = balanced_accuracy_score(har_y, model.predict(har_x))
        model.fit(har_x, har_y); har2ms = balanced_accuracy_score(ms_y[shared_mask], model.predict(ms_x[shared_mask]))
        preds = np.empty_like(y_all)
        for tr, te in GroupKFold(5).split(x_all, y_all, g_all):
            model.fit(x_all[tr], y_all[tr]); preds[te] = model.predict(x_all[te])
        combined = balanced_accuracy_score(y_all, preds)
        out[name] = {"within_motionsense": round(float(within), 3), "ms_to_har": round(float(ms2har), 3), "har_to_ms": round(float(har2ms), 3), "combined": round(float(combined), 3)}
        print(name, out[name], flush=True)
    return out


def main() -> None:
    ms_w, ms_y, ms_g = load_motionsense(); har_w, har_y, har_g = load_ucihar()
    index = {c: i for i, c in enumerate(CLASSES)}
    ms_y = np.array([index[v] for v in ms_y]); har_y = np.array([index[v] for v in har_y])
    results = {}
    for tag, fn in [("v1", window_features), ("v2", window_features_v2)]:
        print("== features", tag, flush=True)
        ms_x = np.stack([fn(w) for w in ms_w]); har_x = np.stack([fn(w) for w in har_w])
        results[tag] = evaluate(ms_x, ms_y, ms_g, har_x, har_y, har_g)
    (HERE / "results" / "experiments.json").write_text(json.dumps(results, indent=2) + "\n")


if __name__ == "__main__":
    main()
