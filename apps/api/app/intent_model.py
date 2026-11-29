"""Learned question-intent classifier, run with plain Python from exported weights.

The model (tf-idf over character and word n-grams into multinomial logistic regression) is trained
and evaluated in research/retrieval/train_intent.py; this file only reproduces its arithmetic so
the API needs no scikit-learn. When the top class is not confident the result is "unknown".
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

MODEL_PATH = Path(__file__).resolve().parent / "intent_model.json"
WORD = re.compile(r"(?u)\b\w+\b")


@lru_cache(maxsize=1)
def load_model() -> dict:
    return json.loads(MODEL_PATH.read_text(encoding="utf-8"))


def features(normalized_question: str) -> str:
    return re.sub(r"\d+", "0", normalized_question)


def _char_ngrams(text: str, low: int, high: int) -> Counter:
    """scikit-learn's `char_wb` analyzer: n-grams inside space-padded words."""

    counts: Counter = Counter()
    for word in text.split():
        padded = f" {word} "
        length = len(padded)
        for n in range(low, high + 1):
            if n >= length:
                counts[padded] += 1
                break
            for start in range(length - n + 1):
                counts[padded[start : start + n]] += 1
    return counts


def _word_ngrams(text: str, low: int, high: int) -> Counter:
    tokens = WORD.findall(text)
    counts: Counter = Counter()
    for n in range(low, high + 1):
        for start in range(len(tokens) - n + 1):
            counts[" ".join(tokens[start : start + n])] += 1
    return counts


def _tfidf(counts: Counter, vocab: dict[str, int], idf: list[float], sublinear: bool) -> dict[int, float]:
    weights: dict[int, float] = {}
    for gram, count in counts.items():
        index = vocab.get(gram)
        if index is None:
            continue
        tf = 1.0 + math.log(count) if sublinear else float(count)
        weights[index] = tf * idf[index]
    norm = math.sqrt(sum(value * value for value in weights.values()))
    if norm:
        for index in weights:
            weights[index] /= norm
    return weights


def probabilities(normalized_question: str) -> dict[str, float]:
    model = load_model()
    text = features(normalized_question)
    char_low, char_high = model["char_ngram_range"]
    word_low, word_high = model["word_ngram_range"]
    chars = _tfidf(_char_ngrams(text, char_low, char_high), model["char_vocab"], model["char_idf"], True)
    words = _tfidf(_word_ngrams(text, word_low, word_high), model["word_vocab"], model["word_idf"], False)
    offset = len(model["char_idf"])
    scores = []
    for row, bias in zip(model["coef"], model["intercept"]):
        total = bias
        for index, value in chars.items():
            total += row[index] * value
        for index, value in words.items():
            total += row[offset + index] * value
        scores.append(total)
    peak = max(scores)
    exps = [math.exp(score - peak) for score in scores]
    denominator = sum(exps)
    return {label: value / denominator for label, value in zip(model["classes"], exps)}


def classify(normalized_question: str) -> tuple[str, float]:
    """The most likely intent and its probability; "unknown" when below the exported threshold."""

    if not normalized_question.strip():
        return "unknown", 1.0
    scored = probabilities(normalized_question)
    label, probability = max(scored.items(), key=lambda item: item[1])
    if probability < load_model()["threshold"]:
        return "unknown", probability
    return label, probability
