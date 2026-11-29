"""Learned activity scorer behind activity events (plain Python port of research/events/train.py).

Given the objects and verbs seen across a short window of observations, it scores ten everyday
kitchen activities and abstains unless one is clearly supported. Weights are a logistic regression
trained on the Breakfast Actions labels (52 people, 1,712 recordings); see docs/EVALUATION.md.
"""

from __future__ import annotations

import json
import math
import re
from functools import lru_cache
from pathlib import Path

MODEL_PATH = Path(__file__).resolve().parent / "activity_model.json"
MIN_TOKENS = 2  # one object alone (a kettle, a cup) never names an activity

# Words a vision description may use for the things the training vocabulary knows about.
SYNONYMS = {
    "eggs": "egg", "mug": "cup", "cups": "cup", "mugs": "cup", "kettle": "water", "teapot": "tea", "teabags": "teabag",
    "oranges": "orange", "juicer": "squeezer", "skillet": "pan", "frying": "fry", "fried": "fry", "scrambled": "stirfry",
    "scrambling": "stirfry", "whisk": "stir", "whisking": "stir", "stirring": "stir", "pouring": "pour", "cutting": "cut",
    "slicing": "cut", "sliced": "cut", "peeling": "peel", "spreading": "smear", "bread": "bun", "roll": "bun", "toast": "bun",
    "cereals": "cereal", "cornflakes": "cereal", "fruits": "fruit", "apple": "fruit", "banana": "fruit", "plates": "plate",
    "bowls": "bowl", "spoon": "spoon", "knives": "knife", "pancakes": "pancake", "batter": "dough", "salt": "salt",
}


@lru_cache(maxsize=1)
def load_model() -> dict:
    return json.loads(MODEL_PATH.read_text())


def _words(text: str | None) -> list[str]:
    return re.findall(r"[a-z]+", (text or "").casefold())


def tokens(texts: list[str | None]) -> list[str]:
    """Map free text to the verb/noun tokens the model was trained on; unknown words are ignored."""

    vocab = set(load_model()["vocab"])
    found: set[str] = set()
    for text in texts:
        for word in _words(text):
            word = SYNONYMS.get(word, word)
            for token in (f"n:{word}", f"v:{word}"):
                if token in vocab:
                    found.add(token)
    return sorted(found)


def probabilities(token_list: list[str]) -> dict[str, float]:
    model = load_model()
    index = {word: i for i, word in enumerate(model["vocab"])}
    present = [index[t] for t in token_list if t in index]
    logits = [
        intercept + sum(row[i] for i in present) for row, intercept in zip(model["coef"], model["intercept"])
    ]
    top = max(logits)
    exp = [math.exp(v - top) for v in logits]
    total = sum(exp)
    return {name: value / total for name, value in zip(model["classes"], exp)}


def classify(token_list: list[str]) -> tuple[str, str, float] | None:
    """(activity key, title, confidence) when one activity is clearly supported, else None."""

    if len(set(token_list)) < MIN_TOKENS:
        return None
    model = load_model()
    scores = probabilities(token_list)
    best = max(scores, key=scores.get)
    if scores[best] < model["threshold"]:
        return None
    return best, model["titles"][best], scores[best]
