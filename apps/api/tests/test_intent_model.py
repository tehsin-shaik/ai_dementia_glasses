"""The learned intent model: exported weights reproduce the trained model, and the vetoes hold."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import intent_model
from app.query_service import detect_intent, normalize_question, rule_intent

from .test_api import client, seed, user_headers  # noqa: F401 - client is a pytest fixture

FIXTURE = Path(__file__).resolve().parents[3] / "research" / "retrieval" / "results" / "intent_parity_fixture.json"
PARITY = json.loads(FIXTURE.read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", PARITY, ids=[case["question"] for case in PARITY])
def test_plain_python_scorer_matches_scikit_learn(case: dict) -> None:
    mine = intent_model.probabilities(normalize_question(case["question"]))
    for label, expected in case["probabilities"].items():
        assert mine[label] == pytest.approx(expected, abs=1e-4), label


def test_exported_model_is_self_consistent() -> None:
    model = intent_model.load_model()
    assert set(model["classes"]) == {
        "object_location", "recent_activity", "time_anchored_activity", "today_recall",
        "schedule", "person_lookup", "unknown",
    }
    width = len(model["char_idf"]) + len(model["word_idf"])
    assert all(len(row) == width for row in model["coef"])
    assert 0.3 <= model["threshold"] <= 0.7


@pytest.mark.parametrize(
    ("question", "intent"),
    [
        # Wordings the hand rules missed; the model reads them.
        ("Any idea where my keys went?", "object_location"),
        ("Do I know Sarah?", "person_lookup"),
        ("Is Sarah my daughter?", "person_lookup"),
        ("Recap my day", "today_recall"),
        ("Anything planned today?", "schedule"),
        ("What was I up to at 10 o'clock?", "time_anchored_activity"),
        ("هل تعرف أين مفاتيحي؟", "object_location"),
        ("من تكون سارة؟", "person_lookup"),
        # The vetoes still hold whatever the model thinks.
        ("Did I take my medicine?", "unknown"),
        ("What should I do now?", "unknown"),
        ("What was the weather at ten fifteen?", "unknown"),
        ("What happened at 10?", "unknown"),
        ("", "unknown"),
    ],
)
def test_detect_intent_reads_paraphrases_and_keeps_vetoes(question: str, intent: str) -> None:
    assert detect_intent(question) == intent


def test_rules_mode_restores_the_original_classifier(monkeypatch: pytest.MonkeyPatch) -> None:
    question = "Do I know Sarah?"
    assert rule_intent(question) == "unknown"
    monkeypatch.setenv("MEMORYCUE_INTENT", "rules")
    assert detect_intent(question) == "unknown"


def test_a_low_confidence_question_is_unknown(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(intent_model, "probabilities", lambda _text: {"schedule": 0.4, "unknown": 0.35, "person_lookup": 0.25})
    assert intent_model.classify("whatever") == ("unknown", 0.4)


def test_person_lookup_grounds_a_name_anywhere_in_the_question(client: TestClient) -> None:
    seed(client)
    body = client.post("/api/query", json={"question": "Is Sarah my daughter?"}, headers=user_headers(1)).json()
    assert body["intent"] == "person_lookup"
    assert body["source_ids"] == ["person:1"]
    assert body["answer"] == "Sarah is your daughter."
    unknown = client.post("/api/query", json={"question": "Do I know Zorblax?"}, headers=user_headers(1)).json()
    assert unknown["intent"] == "unknown" or unknown["source_ids"] == []
    assert unknown["source_ids"] == []
