"""Draw the README/EVALUATION figures from the research result files (docs/images/*.png)."""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "docs" / "images"
INK, RULES, LEARNED, SAGE = "#1f2a24", "#b8c2b6", "#2f6b4f", "#eef3ec"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": INK, "axes.labelcolor": INK,
                     "xtick.color": INK, "ytick.color": INK, "axes.spines.top": False, "axes.spines.right": False})

NAMES = {"object_location": "object location", "recent_activity": "recent activity", "time_anchored_activity": "activity at a time",
         "today_recall": "today's recall", "schedule": "schedule", "person_lookup": "person", "unknown": "out of scope"}


def intent_figure() -> None:
    data = json.loads((ROOT / "retrieval" / "results" / "intent_metrics.json").read_text())
    recall = data["per_intent_recall"]
    intents = [k for k in NAMES if k in recall]
    rules = {k: recall[k]["rules"] for k in intents}
    shipped = {k: recall[k]["shipped"] for k in intents}
    fig, ax = plt.subplots(figsize=(7.2, 3.8), dpi=200)
    y = range(len(intents))
    ax.barh([i + 0.2 for i in y], [rules[k] for k in intents], 0.38, color=RULES, label="hand rules")
    ax.barh([i - 0.2 for i in y], [shipped[k] for k in intents], 0.38, color=LEARNED, label="learned + vetoes (shipped)")
    ax.set_yticks(list(y), [NAMES[k] for k in intents])
    ax.invert_yaxis()
    ax.set_xlim(0, 1)
    ax.set_xlabel("recall on held-out paraphrases (grouped 5-fold, 819 questions)")
    ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(0.5, -0.28), ncol=2)
    fig.tight_layout()
    fig.savefig(OUT / "intent-recall.png", facecolor="white")


def activity_figure() -> None:
    data = json.loads((ROOT / "events" / "results" / "metrics.json").read_text())["by_fraction"]
    xs = [int(float(k) * 100) for k in data]
    fig, axes = plt.subplots(1, 2, figsize=(7.2, 3.0), dpi=200, sharex=True)
    for ax, key, title in zip(axes, ("accuracy", "abstained"), ("activity named correctly", "no activity named")):
        ax.plot(xs, [data[k]["rules"][key] for k in data], "o-", color=RULES, lw=2, label="cue-word rules")
        ax.plot(xs, [data[k]["learned"][key] for k in data], "o-", color=LEARNED, lw=2, label="learned scorer")
        ax.set_title(title, fontsize=10, color=INK)
        ax.set_ylim(0, 1)
        ax.set_xticks(xs, [f"{x}%" for x in xs])
        ax.set_xlabel("portion of the activity seen")
    axes[0].legend(frameon=False)
    fig.tight_layout()
    fig.savefig(OUT / "activity-early-recognition.png", facecolor="white")


if __name__ == "__main__":
    intent_figure()
    activity_figure()
    print("wrote", OUT / "intent-recall.png", OUT / "activity-early-recognition.png")
