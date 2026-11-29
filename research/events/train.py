"""Learned activity scorer: which everyday activity do the things seen so far support?

In:   Breakfast Actions labels (datasets.py)
Out:  results/metrics.json and, with --export, ../../apps/api/app/activity_model.json

An "observation window" is the set of verbs and nouns seen in the first part of a recording; the
model predicts the activity, or abstains when no class is confident enough. Splits are by
participant (the dataset's four official splits), so nobody is in both train and test. The baseline
is a hand rule set in the style of apps/api/app/event_service.py: two matching cue words name
the activity.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, f1_score

from datasets import ACTIVITIES, ROOT, TITLES, Recording, load, tokens

HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"
EXPORT = HERE.parent.parent / "apps" / "api" / "app" / "activity_model.json"
FRACTIONS = (0.25, 0.5, 0.75, 1.0)
CUE_RULES = {
    "cereals": {"n:cereal", "n:bowl", "n:milk"}, "coffee": {"n:coffee", "n:cup", "n:sugar"},
    "friedegg": {"n:egg", "n:pan", "n:oil", "v:fry"}, "juice": {"n:orange", "n:juice", "n:squeezer", "n:glass"},
    "milk": {"n:milk", "n:powder", "n:cup"}, "pancake": {"n:flour", "n:dough", "n:pancake", "n:pan"},
    "salat": {"n:fruit", "v:peel", "v:cut", "n:bowl"}, "sandwich": {"n:bun", "n:butter", "n:topping"},
    "scrambledegg": {"n:egg", "v:stirfry", "n:pan", "v:stir"}, "tea": {"n:teabag", "n:water", "n:tea", "n:cup"},
}


def window_tokens(recording: Recording, fraction: float) -> list[str]:
    total = sum(frames for _, frames in recording.segments)
    seen: list[str] = []
    elapsed = 0
    for action, frames in recording.segments:
        if elapsed >= total * fraction and seen:
            break
        seen += tokens(action)
        elapsed += frames
    return sorted(set(seen))


def rule_predict(bag: list[str]) -> str:
    present = set(bag)
    scored = sorted(((len(present & cues), name) for name, cues in CUE_RULES.items()), reverse=True)
    best, runner = scored[0], scored[1]
    if best[0] >= 2 and best[0] > runner[0]:
        return best[1]
    return "none"


def vocab_of(recordings: list[Recording]) -> list[str]:
    words: set[str] = set()
    for recording in recordings:
        for action, _ in recording.segments:
            words |= set(tokens(action))
    return sorted(words)


def vectorize(bags: list[list[str]], vocab: list[str]) -> np.ndarray:
    index = {w: i for i, w in enumerate(vocab)}
    x = np.zeros((len(bags), len(vocab)), dtype=np.float32)
    for row, bag in enumerate(bags):
        for word in bag:
            if word in index:
                x[row, index[word]] = 1.0
    return x


def splits() -> list[tuple[set[str], set[str]]]:
    out = []
    for k in range(1, 5):
        train = {line.split("_")[0] for line in (ROOT / "splits" / f"train.split{k}.bundle").read_text().split()}
        test = {line.split("_")[0] for line in (ROOT / "splits" / f"test.split{k}.bundle").read_text().split()}
        out.append((train, test))
    return out


def score(gold: list[str], pred: list[str]) -> dict:
    g, p = np.array(gold), np.array(pred)
    answered = p != "none"
    return {
        "accuracy": round(float((g == p).mean()), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(gold, pred)), 4),
        "macro_f1": round(float(f1_score(gold, pred, average="macro", labels=ACTIVITIES, zero_division=0)), 4),
        "abstained": round(float((~answered).mean()), 4),
        "wrong_when_answered": round(float(((g != p) & answered).sum() / max(1, answered.sum())), 4),
        "n": int(len(gold)),
    }


def fit(x: np.ndarray, y: list[str]) -> LogisticRegression:
    return LogisticRegression(C=2.0, max_iter=3000, class_weight="balanced").fit(x, y)


def decide(proba: np.ndarray, classes: list[str], threshold: float) -> list[str]:
    return [classes[int(i)] if row[i] >= threshold else "none" for row in proba for i in [int(np.argmax(row))]]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--export", action="store_true")
    parser.add_argument("--threshold", type=float, default=0.6)
    args = parser.parse_args()
    recordings = load()
    vocab = vocab_of(recordings)
    print(f"{len(recordings)} recordings, {len({r.participant for r in recordings})} participants, {len(vocab)} tokens")

    report: dict = {"setup": {"recordings": len(recordings), "vocab": len(vocab), "threshold": args.threshold,
                              "split": "4 official participant splits", "model": "logistic regression on binary verb/noun bag"},
                    "by_fraction": {}}
    for fraction in FRACTIONS:
        gold, rules, learned = [], [], []
        for train_people, test_people in splits():
            train = [r for r in recordings if r.participant in train_people]
            test = [r for r in recordings if r.participant in test_people]
            # Train on every fraction so the model has seen partial windows.
            x_train = np.vstack([vectorize([window_tokens(r, f) for r in train], vocab) for f in FRACTIONS])
            y_train = [r.activity for _ in FRACTIONS for r in train]
            model = fit(x_train, y_train)
            bags = [window_tokens(r, fraction) for r in test]
            proba = model.predict_proba(vectorize(bags, vocab))
            learned += decide(proba, list(model.classes_), args.threshold)
            rules += [rule_predict(bag) for bag in bags]
            gold += [r.activity for r in test]
        report["by_fraction"][str(fraction)] = {"rules": score(gold, rules), "learned": score(gold, learned)}
        print(f"first {int(fraction*100)}% seen: rules {report['by_fraction'][str(fraction)]['rules']}  learned {report['by_fraction'][str(fraction)]['learned']}")

    RESULTS.mkdir(exist_ok=True)
    if args.export:
        x_all = np.vstack([vectorize([window_tokens(r, f) for r in recordings], vocab) for f in FRACTIONS])
        y_all = [r.activity for _ in FRACTIONS for r in recordings]
        model = fit(x_all, y_all)
        sample = [window_tokens(r, f) for r, f in zip(recordings[::40], FRACTIONS * 100)]
        proba = model.predict_proba(vectorize(sample, vocab))
        EXPORT.write_text(json.dumps({
            "classes": list(model.classes_), "titles": TITLES, "vocab": vocab, "threshold": args.threshold,
            "coef": [[round(float(v), 5) for v in row] for row in model.coef_],
            "intercept": [round(float(v), 5) for v in model.intercept_],
            "trained_on": "Breakfast Actions labels, 1712 recordings, 52 participants",
        }) + "\n")
        (RESULTS / "parity_fixture.json").write_text(json.dumps([
            {"tokens": bag, "probabilities": {c: round(float(v), 6) for c, v in zip(model.classes_, row)}}
            for bag, row in zip(sample, proba)
        ], indent=1) + "\n")
        report["export"] = str(EXPORT)
        print(f"exported {EXPORT} ({EXPORT.stat().st_size // 1024} KB), parity fixture {len(sample)}")
    (RESULTS / "metrics.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
