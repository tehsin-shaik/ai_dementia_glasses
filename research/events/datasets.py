"""Breakfast Actions (Kuehne et al., 2014): per-frame fine-grained action labels for 1,712 recordings
of 52 people preparing 10 breakfast dishes. Only the text labels are used, never video.

Each recording becomes a sequence of (action, duration) segments; actions are split into a verb and
the nouns they mention (take_bowl -> take, bowl) so the vocabulary is the kind of thing a vision
model reports about a capture: objects seen and what is being done with them.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(os.environ.get("BREAKFAST_ROOT", Path.home() / "datasets" / "breakfast"))
ACTIVITIES = ["cereals", "coffee", "friedegg", "juice", "milk", "pancake", "salat", "sandwich", "scrambledegg", "tea"]
TITLES = {
    "cereals": "Preparing cereal", "coffee": "Making coffee", "friedegg": "Frying an egg", "juice": "Squeezing juice",
    "milk": "Making hot milk", "pancake": "Making pancakes", "salat": "Preparing fruit salad", "sandwich": "Making a sandwich",
    "scrambledegg": "Scrambling eggs", "tea": "Making tea",
}
NOUN_FIX = {"saltnpepper": ["salt", "pepper"], "egg2plate": ["egg", "plate"], "egg2pan": ["egg", "pan"], "dough2pan": ["dough", "pan"],
            "pancake2plate": ["pancake", "plate"], "fruit2bowl": ["fruit", "bowl"], "toppingOnTop": ["topping"], "bunTogether": ["bun"],
            "cereals": ["cereal"], "eggs": ["egg"]}


@dataclass(frozen=True)
class Recording:
    participant: str
    camera: str
    activity: str
    segments: tuple[tuple[str, int], ...]  # (action, frames), SIL removed


def tokens(action: str) -> list[str]:
    verb, _, rest = action.partition("_")
    out = [f"v:{verb}"]
    for part in re.split(r"_", rest) if rest else []:
        out += [f"n:{n}" for n in NOUN_FIX.get(part, [part])]
    return out


def load() -> list[Recording]:
    recordings = []
    for path in sorted((ROOT / "groundTruth").glob("*.txt")):
        participant, camera, _, activity = path.stem.split("_", 3)
        frames = path.read_text().split()
        segments: list[tuple[str, int]] = []
        for label in frames:
            if label == "SIL":
                continue
            if segments and segments[-1][0] == label:
                segments[-1] = (label, segments[-1][1] + 1)
            else:
                segments.append((label, 1))
        if segments:
            recordings.append(Recording(participant, camera, activity, tuple(segments)))
    return recordings
