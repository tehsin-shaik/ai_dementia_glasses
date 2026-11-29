"""Train and evaluate the question-intent model for /api/query.

In:   questions.json (paraphrase families with slots)
Out:  results/intent_metrics.json and, with --export, ../../apps/api/app/intent_model.json

Evaluation holds out whole paraphrase families (GroupKFold), so every score is on wording the
model never saw. The hand-written rule classifier in apps/api/app/query_service.py is scored on the
same folds as the baseline.
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, f1_score
from sklearn.model_selection import GroupKFold

HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"
API = HERE.parent.parent / "apps" / "api"
EXPORT = API / "app" / "intent_model.json"
sys.path.insert(0, str(API))
from app.query_service import apply_vetoes, normalize_question, rule_intent as detect_intent  # noqa: E402

INTENTS = [
    "object_location", "recent_activity", "time_anchored_activity", "today_recall",
    "schedule", "person_lookup", "unknown",
]
FILLS_PER_TEMPLATE = 3
SLOT = re.compile(r"\{(\w+)\}")


def expand(spec: dict, seed: int = 7) -> tuple[list[str], list[str], list[int], list[str]]:
    rng = random.Random(seed)
    texts, labels, groups, langs = [], [], [], []
    group = 0
    for family in spec["families"]:
        for template in family["templates"]:
            slots = SLOT.findall(template)
            fills = [{}] if not slots else [
                {name: rng.choice(spec["slots"][name]) for name in slots} for _ in range(FILLS_PER_TEMPLATE)
            ]
            seen = set()
            for fill in fills:
                text = template.format(**fill)
                if text in seen:
                    continue
                seen.add(text)
                texts.append(text)
                labels.append(family["intent"])
                groups.append(group)
                langs.append(family["lang"])
            group += 1
    return texts, labels, groups, langs


def featurize(text: str) -> str:
    """The same cheap normalisation the API applies, then digits collapsed so times generalise."""

    normalized = normalize_question(text)
    return re.sub(r"\d+", "0", normalized)


def build_model() -> tuple[TfidfVectorizer, TfidfVectorizer, LogisticRegression]:
    chars = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), min_df=2, sublinear_tf=True)
    words = TfidfVectorizer(analyzer="word", ngram_range=(1, 2), min_df=1, token_pattern=r"(?u)\b\w+\b")
    clf = LogisticRegression(C=6.0, max_iter=4000, class_weight="balanced")
    return chars, words, clf


def fit(texts, labels):
    chars, words, clf = build_model()
    feats = [featurize(t) for t in texts]
    from scipy.sparse import hstack

    x = hstack([chars.fit_transform(feats), words.fit_transform(feats)]).tocsr()
    clf.fit(x, labels)
    return chars, words, clf


def predict_proba(model, texts):
    chars, words, clf = model
    from scipy.sparse import hstack

    feats = [featurize(t) for t in texts]
    x = hstack([chars.transform(feats), words.transform(feats)]).tocsr()
    return clf.predict_proba(x), list(clf.classes_)


def decide(proba: np.ndarray, classes: list[str], threshold: float) -> list[str]:
    out = []
    for row in proba:
        best = int(np.argmax(row))
        out.append(classes[best] if row[best] >= threshold else "unknown")
    return out


def score(gold: list[str], pred: list[str]) -> dict:
    gold_a, pred_a = np.array(gold), np.array(pred)
    known = gold_a != "unknown"
    return {
        "accuracy": round(float((gold_a == pred_a).mean()), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(gold, pred)), 4),
        "macro_f1": round(float(f1_score(gold, pred, average="macro", labels=INTENTS, zero_division=0)), 4),
        # A known question answered with the wrong non-unknown intent: the answer would be about the wrong thing.
        "wrong_intent_rate": round(float(((pred_a != gold_a) & (pred_a != "unknown") & known).sum() / max(1, known.sum())), 4),
        # A known question refused: safe but unhelpful.
        "missed_known_rate": round(float(((pred_a == "unknown") & known).sum() / max(1, known.sum())), 4),
        # An out-of-scope question given a real intent: the retrieval layer must still refuse it.
        "out_of_scope_answered_rate": round(float(((pred_a != "unknown") & ~known).sum() / max(1, (~known).sum())), 4),
        "n": int(len(gold)),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--export", action="store_true")
    parser.add_argument("--threshold", type=float, default=0.45)
    args = parser.parse_args()

    spec = json.loads((HERE / "questions.json").read_text(encoding="utf-8"))
    texts, labels, groups, langs = expand(spec)
    print(f"{len(texts)} questions from {len(set(groups))} paraphrase families; per intent {dict(Counter(labels))}")

    folds = GroupKFold(n_splits=5)
    rule_pred, model_pred, model_raw, hybrid_pred, gold, fold_langs = [], [], [], [], [], []
    all_proba, all_classes = [], None
    for train, test in folds.split(texts, labels, groups):
        model = fit([texts[i] for i in train], [labels[i] for i in train])
        proba, classes = predict_proba(model, [texts[i] for i in test])
        all_proba.append(proba)
        all_classes = classes
        model_pred += decide(proba, classes, args.threshold)
        model_raw += decide(proba, classes, 0.0)
        hybrid_pred += [apply_vetoes(texts[i], p) for i, p in zip(test, decide(proba, classes, args.threshold))]
        rule_pred += [detect_intent(texts[i]) for i in test]
        gold += [labels[i] for i in test]
        fold_langs += [langs[i] for i in test]

    report = {
        "setup": {
            "questions": len(texts), "families": len(set(groups)), "folds": 5, "split": "GroupKFold by paraphrase family",
            "threshold": args.threshold, "features": "char_wb 2-4 tf-idf + word 1-2 tf-idf, digits collapsed",
            "model": "multinomial logistic regression, class_weight=balanced",
        },
        "rules": score(gold, rule_pred),
        "learned": score(gold, model_pred),
        "shipped_learned_plus_vetoes": score(gold, hybrid_pred),
        "learned_no_threshold": score(gold, model_raw),
        "threshold_sweep": {
            str(t): score(gold, decide(np.vstack(all_proba), all_classes, t)) for t in (0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6)
        },
        "by_language": {
            lang: {
                "rules": score([g for g, l in zip(gold, fold_langs) if l == lang], [p for p, l in zip(rule_pred, fold_langs) if l == lang]),
                "learned": score([g for g, l in zip(gold, fold_langs) if l == lang], [p for p, l in zip(model_pred, fold_langs) if l == lang]),
                "shipped": score([g for g, l in zip(gold, fold_langs) if l == lang], [p for p, l in zip(hybrid_pred, fold_langs) if l == lang]),
            }
            for lang in ("en", "ar")
        },
        "per_intent_recall": {
            intent: {
                "rules": round(sum(1 for g, p in zip(gold, rule_pred) if g == intent and p == intent) / max(1, gold.count(intent)), 3),
                "learned": round(sum(1 for g, p in zip(gold, model_pred) if g == intent and p == intent) / max(1, gold.count(intent)), 3),
                "shipped": round(sum(1 for g, p in zip(gold, hybrid_pred) if g == intent and p == intent) / max(1, gold.count(intent)), 3),
            }
            for intent in INTENTS
        },
        "learned_errors": sorted({(g, p, t) for g, p, t in zip(gold, hybrid_pred, [texts[i] for _, test in folds.split(texts, labels, groups) for i in test]) if g != p}),
    }
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "intent_metrics.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("rules", "learned", "shipped_learned_plus_vetoes", "learned_no_threshold")}, indent=2))
    print(json.dumps(report["per_intent_recall"], indent=2))
    for t, row in report["threshold_sweep"].items():
        print(f"t={t}: acc {row['accuracy']} wrong {row['wrong_intent_rate']} missed {row['missed_known_rate']} oos-answered {row['out_of_scope_answered_rate']}")
    print(f"{len(report['learned_errors'])} learned errors (held-out)")

    if args.export:
        chars, words, clf = fit(texts, labels)
        payload = {
            "classes": list(clf.classes_),
            "threshold": args.threshold,
            "char_ngram_range": list(chars.ngram_range),
            "word_ngram_range": list(words.ngram_range),
            "char_vocab": {k: int(v) for k, v in chars.vocabulary_.items()},
            "char_idf": [round(float(v), 5) for v in chars.idf_],
            "word_vocab": {k: int(v) for k, v in words.vocabulary_.items()},
            "word_idf": [round(float(v), 5) for v in words.idf_],
            "coef": [[round(float(v), 5) for v in row] for row in clf.coef_],
            "intercept": [round(float(v), 5) for v in clf.intercept_],
            "trained_on": {"questions": len(texts), "families": len(set(groups))},
        }
        EXPORT.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"exported {EXPORT} ({EXPORT.stat().st_size // 1024} KB)")
        # Every 9th question with its scikit-learn probabilities: the API test checks the plain-Python scorer matches.
        sample = texts[::9]
        proba, classes = predict_proba((chars, words, clf), sample)
        fixture = [
            {"question": t, "probabilities": {c: round(float(v), 6) for c, v in zip(classes, row)}}
            for t, row in zip(sample, proba)
        ]
        (RESULTS / "intent_parity_fixture.json").write_text(json.dumps(fixture, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"parity fixture: {len(fixture)} questions")


if __name__ == "__main__":
    main()
