"""The learned activity scorer: parity with the research export, abstention, and its events."""

import json
from pathlib import Path

import pytest
from sqlalchemy.orm import Session

from app import activity_model
from app.memory_service import observation_events
from app.observation_service import ObservationInput, create_observation
from tests.test_memory_architecture import at, db, engine, make_user, session_factory  # noqa: F401

FIXTURE = Path(__file__).resolve().parents[3] / "research" / "events" / "results" / "parity_fixture.json"


def test_plain_python_scores_match_the_trained_model() -> None:
    for case in json.loads(FIXTURE.read_text()):
        scores = activity_model.probabilities(case["tokens"])
        for name, expected in case["probabilities"].items():
            assert scores[name] == pytest.approx(expected, abs=1e-4)


def test_export_shape_is_consistent() -> None:
    model = activity_model.load_model()
    assert len(model["coef"]) == len(model["classes"]) == len(model["intercept"]) == 10
    assert all(len(row) == len(model["vocab"]) for row in model["coef"])
    assert set(model["titles"]) == set(model["classes"])


@pytest.mark.parametrize(
    ("texts", "activity"),
    [
        (["A bowl of cereal and a milk carton on the counter"], "cereals"),
        (["Kettle boiling", "a teabag in a mug"], "tea"),
        (["Cutting an orange", "a glass and a juicer"], "juice"),
        (["Spreading butter on bread", "cheese topping"], "sandwich"),
    ],
)
def test_clear_scenes_are_named(texts: list[str], activity: str) -> None:
    result = activity_model.classify(activity_model.tokens(texts))
    assert result is not None and result[0] == activity


@pytest.mark.parametrize("texts", [[], ["Keys and a coat by the door"], ["Eggs in a pan"], ["A cup on a table"], ["A kettle on the counter"]])
def test_unclear_or_unknown_scenes_abstain(texts: list[str]) -> None:
    assert activity_model.classify(activity_model.tokens(texts)) is None


def test_learned_activity_becomes_one_event_across_the_window(db: Session) -> None:
    user = make_user(db)
    first = create_observation(
        db, user.id, ObservationInput(timestamp=at(8, 0), location_label="Kitchen", description="A bowl and a box of cereal.")
    )
    events = observation_events(db, first.id)
    assert [event.inference for event in events] == ["model:cereals"]
    assert events[0].title == "Preparing cereal"
    assert events[0].confidence <= 0.9
    second = create_observation(
        db, user.id, ObservationInput(timestamp=at(8, 3), location_label="Kitchen", description="Pouring milk into the bowl.")
    )
    db.commit()
    assert [event.id for event in observation_events(db, second.id)] == [events[0].id]


def test_rules_still_cover_what_the_model_does_not(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    user = make_user(db)
    create_observation(db, user.id, ObservationInput(timestamp=at(17, 0), description="Keys on the hook."))
    leaving = create_observation(db, user.id, ObservationInput(timestamp=at(17, 2), description="Putting on a coat."))
    db.commit()
    assert [event.inference for event in observation_events(db, leaving.id)] == ["rule:leaving_home"]

    monkeypatch.setenv("MEMORYCUE_ACTIVITY", "rules")
    other = make_user(db)
    cereal = create_observation(
        db, other.id, ObservationInput(timestamp=at(8, 0), location_label="Kitchen", description="A bowl of cereal and milk.")
    )
    db.commit()
    assert "model:cereals" not in [event.inference for event in observation_events(db, cereal.id)]
