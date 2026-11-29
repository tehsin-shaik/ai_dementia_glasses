"""Windowed accelerometer features shared by training and the exported phone model.

The phone runs the same arithmetic in TypeScript (apps/mobile/src/lib/motionModel.ts), so keep
this list small, orientation-independent (magnitude-first), and in a fixed order.
"""

from __future__ import annotations

import numpy as np

SAMPLE_HZ = 50
WINDOW_SECONDS = 2.56
WINDOW = int(SAMPLE_HZ * WINDOW_SECONDS)  # 128 samples
STEP = WINDOW // 2

FEATURE_NAMES = [
    "mag_mean",
    "mag_std",
    "mag_min",
    "mag_max",
    "mag_range",
    "mag_iqr",
    "mag_rms_detrended",
    "mag_zero_crossings",
    "mag_dominant_hz",
    "mag_band_0_3hz",
    "mag_band_3_8hz",
    "axis_std_mean",
    "axis_std_max",
    "jerk_rms",
]


def window_features(xyz: np.ndarray) -> np.ndarray:
    """xyz: (n, 3) total acceleration in g, n == WINDOW. Returns (len(FEATURE_NAMES),)."""

    mag = np.linalg.norm(xyz, axis=1)
    detrended = mag - mag.mean()
    q75, q25 = np.percentile(mag, [75, 25])
    signs = np.sign(detrended)
    zero_crossings = float(np.sum(signs[1:] * signs[:-1] < 0))
    spectrum = np.abs(np.fft.rfft(detrended))
    freqs = np.fft.rfftfreq(len(detrended), d=1.0 / SAMPLE_HZ)
    power = spectrum**2
    total = float(power[1:].sum()) + 1e-9
    dominant_hz = float(freqs[1:][np.argmax(power[1:])]) if len(power) > 1 else 0.0
    band_low = float(power[(freqs > 0) & (freqs <= 3)].sum()) / total
    band_mid = float(power[(freqs > 3) & (freqs <= 8)].sum()) / total
    axis_std = xyz.std(axis=0)
    jerk = np.diff(mag) * SAMPLE_HZ
    return np.array(
        [
            mag.mean(),
            mag.std(),
            mag.min(),
            mag.max(),
            mag.max() - mag.min(),
            q75 - q25,
            float(np.sqrt(np.mean(detrended**2))),
            zero_crossings,
            dominant_hz,
            band_low,
            band_mid,
            float(axis_std.mean()),
            float(axis_std.max()),
            float(np.sqrt(np.mean(jerk**2))),
        ],
        dtype=np.float64,
    )


def sliding_windows(xyz: np.ndarray) -> np.ndarray:
    """(n, 3) -> (k, WINDOW, 3) with 50% overlap."""

    if len(xyz) < WINDOW:
        return np.empty((0, WINDOW, 3))
    starts = range(0, len(xyz) - WINDOW + 1, STEP)
    return np.stack([xyz[s : s + WINDOW] for s in starts])
