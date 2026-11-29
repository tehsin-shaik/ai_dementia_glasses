"""Sanity checks that run without the datasets: feature shape, determinism, and that the exported model
tells a still window from a walking one. Run with `pytest research/motion`."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from features import FEATURE_NAMES, SAMPLE_HZ, WINDOW, window_features
from features_v2 import V2_EXTRA, window_features_v2

MODEL = Path(__file__).parents[2] / "apps" / "mobile" / "src" / "lib" / "motionModel.json"


def _still() -> np.ndarray:
    rng = np.random.default_rng(1)
    return np.tile([0.02, 0.98, 0.1], (WINDOW, 1)) + rng.normal(0, 0.005, (WINDOW, 3))


def _walking() -> np.ndarray:
    t = np.arange(WINDOW) / SAMPLE_HZ
    rng = np.random.default_rng(2)
    vertical = 1.0 + 0.35 * np.sin(2 * np.pi * 1.9 * t)
    lateral = 0.15 * np.sin(2 * np.pi * 0.95 * t)
    return np.stack([lateral, vertical, 0.1 + 0.1 * np.sin(2 * np.pi * 1.9 * t + 1)], axis=1) + rng.normal(0, 0.02, (WINDOW, 3))


def _predict(xyz: np.ndarray) -> str:
    model = json.loads(MODEL.read_text())
    f = window_features_v2(xyz)
    z = (f - np.array(model["mean"])) / np.array(model["scale"])
    logits = np.array(model["coef"]) @ z + np.array(model["intercept"])
    return model["classes"][int(np.argmax(logits))]


def test_feature_vectors_have_the_documented_shape_and_are_deterministic() -> None:
    xyz = _walking()
    assert window_features(xyz).shape == (len(FEATURE_NAMES),)
    v2 = window_features_v2(xyz)
    assert v2.shape == (len(FEATURE_NAMES) + len(V2_EXTRA),)
    assert np.allclose(v2, window_features_v2(xyz))
    assert np.all(np.isfinite(v2))


def test_exported_model_matches_feature_order() -> None:
    model = json.loads(MODEL.read_text())
    assert model["features"] == [*FEATURE_NAMES, *V2_EXTRA]
    assert len(model["mean"]) == len(model["features"]) == len(model["coef"][0])
    assert model["window_samples"] == WINDOW and model["sample_hz"] == SAMPLE_HZ


def test_exported_model_separates_still_from_moving() -> None:
    assert _predict(_still()) == "still"
    # A synthetic sinusoid is not real gait; the model may call it walking or stairs, but never still.
    assert _predict(_walking()) in {"walking", "stairs"}


def test_gravity_split_is_orientation_independent() -> None:
    xyz = _walking()
    rotated = xyz[:, [2, 0, 1]] * np.array([1, -1, 1])  # same motion, phone turned
    a, b = window_features_v2(xyz), window_features_v2(rotated)
    v2_slice = slice(len(FEATURE_NAMES), None)
    assert np.allclose(a[v2_slice], b[v2_slice], rtol=1e-6, atol=1e-6)
