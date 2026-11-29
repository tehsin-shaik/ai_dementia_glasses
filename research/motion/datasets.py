"""Loaders that turn two public phone-accelerometer datasets into (windows, labels, subjects).

Labels are collapsed to four everyday classes the Safe screen can explain:
  still     sitting, standing, lying
  walking   level walking
  stairs    walking up or down stairs
  vigorous  jogging (MotionSense only; UCI HAR has no such class)

MotionSense (Malekzadeh et al., 2018): iPhone 6s in the front trouser pocket, 50 Hz, 24 subjects.
UCI HAR (Anguita et al., 2013): Samsung Galaxy S II at the waist, 50 Hz, 30 subjects, 128-sample windows.
"""

from __future__ import annotations

import os
from pathlib import Path

import numpy as np
import pandas as pd

from features import sliding_windows

CLASSES = ["still", "walking", "stairs", "vigorous"]

DATA_ROOT = Path(os.environ.get("MOTION_DATA_ROOT", Path.home() / "datasets"))

MOTIONSENSE_LABELS = {"sit": "still", "std": "still", "wlk": "walking", "ups": "stairs", "dws": "stairs", "jog": "vigorous"}
UCIHAR_LABELS = {1: "walking", 2: "stairs", 3: "stairs", 4: "still", 5: "still", 6: "still"}


def load_motionsense(root: Path = DATA_ROOT) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    base = root / "motionsense" / "motion-sense-master" / "data" / "A_DeviceMotion_data"
    windows, labels, subjects = [], [], []
    for trial_dir in sorted(base.iterdir()):
        activity = trial_dir.name.split("_")[0]
        label = MOTIONSENSE_LABELS.get(activity)
        if label is None:
            continue
        for csv in sorted(trial_dir.glob("sub_*.csv")):
            subject = int(csv.stem.split("_")[1])
            frame = pd.read_csv(csv)
            # userAcceleration excludes gravity; add it back so both datasets carry total acceleration in g.
            xyz = frame[["userAcceleration.x", "userAcceleration.y", "userAcceleration.z"]].to_numpy() + frame[["gravity.x", "gravity.y", "gravity.z"]].to_numpy()
            w = sliding_windows(xyz)
            windows.append(w)
            labels += [label] * len(w)
            subjects += [f"ms{subject}"] * len(w)
    return np.concatenate(windows), np.array(labels), np.array(subjects)


def load_ucihar(root: Path = DATA_ROOT) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    base = root / "ucihar" / "UCI HAR Dataset"
    windows, labels, subjects = [], [], []
    for split in ("train", "test"):
        axes = [np.loadtxt(base / split / "Inertial Signals" / f"total_acc_{axis}_{split}.txt") for axis in "xyz"]
        xyz = np.stack(axes, axis=-1)  # (n_windows, 128, 3)
        y = np.loadtxt(base / split / f"y_{split}.txt", dtype=int)
        subj = np.loadtxt(base / split / f"subject_{split}.txt", dtype=int)
        windows.append(xyz)
        labels += [UCIHAR_LABELS[int(v)] for v in y]
        subjects += [f"har{int(s)}" for s in subj]
    return np.concatenate(windows), np.array(labels), np.array(subjects)
