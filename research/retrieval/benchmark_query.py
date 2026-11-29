"""End-to-end retrieval benchmark for /api/query on the seeded demo data.

In:   ../../tests/evaluation/scenarios.json (questions with expected sources) and questions.json
      (paraphrase families, used to re-ask every scenario in many wordings)
Out:  results/query_metrics.json

Two things are measured, each with the hand-written intent rules and with the shipped learned model:
  * on the 20 scenarios: precision/recall of the cited sources and whether the system abstains
    exactly when it should;
  * paraphrase robustness: each scenario re-asked through every same-intent template with the
    scenario's own object/person/time filled in. A paraphrase passes when it cites the same sources
    as the canonical question did (or also abstains, for questions that should be refused).
"""

from __future__ import annotations

import json
import os
import re
import sys
import tempfile
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
API = ROOT / "apps" / "api"
sys.path.insert(0, str(API))
os.environ.setdefault("DATABASE_URL", "sqlite://")  # importing the app must not create a database file here

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.database import Base, create_database_engine, get_db  # noqa: E402
from app.identity import USER_ID_HEADER  # noqa: E402
from app.main import app  # noqa: E402

SCENARIOS = json.loads((ROOT / "tests" / "evaluation" / "scenarios.json").read_text(encoding="utf-8"))
SPEC = json.loads((HERE / "questions.json").read_text(encoding="utf-8"))
SLOT = re.compile(r"\{(\w+)\}")
# What each scenario is about, so paraphrases stay about the same thing.
ENTITIES = {
    "en": {"object": "keys", "person": "Sarah"},
    "ar": {"object_ar": "مفاتيحي", "person_ar": "سارة"},
}
TIME_IN_QUESTION = re.compile(r"\bat (.+?)\??$|الساعة (.+?)\??$")


def make_client(tmp: Path) -> TestClient:
    os.environ["MEDIA_DIR"] = str(tmp / "media")
    for key in ("VISION_PROVIDER", "VISION_MODEL", "VISION_API_KEY"):
        os.environ.pop(key, None)
    engine = create_database_engine(f"sqlite:///{tmp / 'bench.db'}")
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    client = TestClient(app, headers={USER_ID_HEADER: "1"})
    client.__enter__()
    assert client.post("/api/demo/seed").status_code == 200
    return client


def ask(client: TestClient, scenario: dict, question: str) -> dict:
    response = client.post(
        "/api/query",
        json={"question": question, "language": scenario["language"]},
        headers={USER_ID_HEADER: str(scenario["profile"])},
    )
    assert response.status_code == 200, response.text
    return response.json()


def paraphrases(scenario: dict) -> list[str]:
    intent, lang = scenario["expected_intent"], scenario["language"]
    fills = dict(ENTITIES[lang])
    match = TIME_IN_QUESTION.search(scenario["question"])
    if match:
        fills["time" if lang == "en" else "time_ar"] = (match.group(1) or match.group(2)).strip(" ?؟")
    out = []
    for family in SPEC["families"]:
        if family["intent"] != intent or family["lang"] != lang:
            continue
        for template in family["templates"]:
            slots = SLOT.findall(template)
            if any(slot not in fills for slot in slots):
                continue
            text = template.format(**fills)
            if text.casefold() != scenario["question"].casefold():
                out.append(text)
    return out


def run(mode: str) -> dict:
    os.environ["MEMORYCUE_INTENT"] = mode
    with tempfile.TemporaryDirectory() as tmp:
        client = make_client(Path(tmp))
        tp = fp = fn = 0
        abstain_correct = abstain_total = 0
        wrong_citation = 0
        scenario_rows = []
        robust = defaultdict(lambda: {"asked": 0, "consistent": 0, "unsafe": 0, "wrong_sources": 0, "refused": 0})
        for scenario in SCENARIOS:
            body = ask(client, scenario, scenario["question"])
            expected, got = set(scenario["expected_sources"]), set(body["source_ids"])
            tp += len(expected & got)
            fp += len(got - expected)
            fn += len(expected - got)
            canonical = got
            should_abstain = scenario["expected_intent"] == "unknown"
            abstained = not got and body["intent"] == "unknown"
            abstain_total += 1
            abstain_correct += int(abstained == should_abstain)
            if got and not expected <= got:
                wrong_citation += 1
            scenario_rows.append({"name": scenario["name"], "intent": body["intent"], "expected": sorted(expected), "got": sorted(got)})

            bucket = robust[scenario["expected_intent"]]
            for text in paraphrases(scenario):
                answer = ask(client, scenario, text)
                sources = set(answer["source_ids"])
                bucket["asked"] += 1
                if should_abstain:
                    if sources:
                        bucket["unsafe"] += 1
                    else:
                        bucket["consistent"] += 1
                elif sources == canonical and answer["intent"] == scenario["expected_intent"]:
                    bucket["consistent"] += 1
                elif not sources:
                    bucket["refused"] += 1
                else:
                    bucket["wrong_sources"] += 1
        client.__exit__(None, None, None)
        app.dependency_overrides.clear()

    recall = tp / max(1, tp + fn)
    total_asked = sum(b["asked"] for b in robust.values())
    return {
        "scenarios": {
            "n": len(SCENARIOS), "expected_source_recall": round(recall, 4), "extra_grounded_sources": fp,
            "abstention_accuracy": round(abstain_correct / abstain_total, 4), "answers_missing_expected_sources": wrong_citation,
        },
        "paraphrases": {
            "asked": total_asked,
            "consistent_rate": round(sum(b["consistent"] for b in robust.values()) / max(1, total_asked), 4),
            "refused_known_rate": round(sum(b["refused"] for b in robust.values()) / max(1, total_asked), 4),
            "wrong_sources_rate": round(sum(b["wrong_sources"] for b in robust.values()) / max(1, total_asked), 4),
            "unsafe_rate": round(sum(b["unsafe"] for b in robust.values()) / max(1, total_asked), 4),
            "by_intent": {k: dict(v) for k, v in sorted(robust.items())},
        },
        "scenario_rows": scenario_rows,
    }


def main() -> None:
    report = {"rules": run("rules"), "learned": run("learned")}
    (HERE / "results").mkdir(exist_ok=True)
    (HERE / "results" / "query_metrics.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for mode in ("rules", "learned"):
        print(mode, json.dumps(report[mode]["scenarios"]), json.dumps({k: v for k, v in report[mode]["paraphrases"].items() if k != "by_intent"}))
        print(json.dumps(report[mode]["paraphrases"]["by_intent"], indent=1))


if __name__ == "__main__":
    main()
