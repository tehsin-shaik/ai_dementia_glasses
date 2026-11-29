"""Second feature set: splits acceleration into the gravity (vertical) direction and the plane across it.

Estimating the gravity axis from the window's own mean makes the features independent of how the phone
sits in a pocket or on a belt, which is where the first feature set lost accuracy across datasets.
"""

from __future__ import annotations

import numpy as np

from features import SAMPLE_HZ, window_features

BANDS = [(0, 1), (1, 2), (2, 3), (3, 5), (5, 8), (8, 12)]

V2_EXTRA = [
    "vert_std", "vert_range", "vert_rms_detrended", "horiz_std", "horiz_range", "horiz_rms",
    "vert_to_horiz_ratio",
    *[f"mag_band_{lo}_{hi}hz" for lo, hi in BANDS],
    "vert_dominant_hz", "horiz_dominant_hz",
    "autocorr_peak", "autocorr_lag_s",
    "mag_skew", "mag_kurtosis", "mag_p10", "mag_p90",
]


def _band_fractions(signal: np.ndarray) -> tuple[list[float], float]:
    spectrum = np.abs(np.fft.rfft(signal - signal.mean())) ** 2
    freqs = np.fft.rfftfreq(len(signal), d=1.0 / SAMPLE_HZ)
    total = float(spectrum[1:].sum()) + 1e-9
    fractions = [float(spectrum[(freqs > lo) & (freqs <= hi)].sum()) / total for lo, hi in BANDS]
    dominant = float(freqs[1:][np.argmax(spectrum[1:])])
    return fractions, dominant


def _autocorr_peak(signal: np.ndarray) -> tuple[float, float]:
    x = signal - signal.mean()
    denom = float(np.dot(x, x)) + 1e-9
    ac = np.correlate(x, x, mode="full")[len(x) - 1 :] / denom
    lo, hi = int(0.3 * SAMPLE_HZ), int(2.0 * SAMPLE_HZ)  # step periods 0.3–2 s
    segment = ac[lo:hi]
    if len(segment) == 0:
        return 0.0, 0.0
    k = int(np.argmax(segment))
    return float(segment[k]), float((lo + k) / SAMPLE_HZ)


def window_features_v2(xyz: np.ndarray) -> np.ndarray:
    base = window_features(xyz)
    gravity = xyz.mean(axis=0)
    g_norm = np.linalg.norm(gravity) + 1e-9
    g_dir = gravity / g_norm
    vert = xyz @ g_dir
    horiz_vec = xyz - np.outer(vert, g_dir)
    horiz = np.linalg.norm(horiz_vec, axis=1)
    vert_d = vert - vert.mean()
    mag = np.linalg.norm(xyz, axis=1)
    mag_d = mag - mag.mean()
    bands, _ = _band_fractions(mag)
    _, vert_dom = _band_fractions(vert)
    _, horiz_dom = _band_fractions(horiz)
    ac_peak, ac_lag = _autocorr_peak(mag)
    s = mag_d.std() + 1e-9
    skew = float(np.mean(mag_d**3) / s**3)
    kurt = float(np.mean(mag_d**4) / s**4)
    extra = [
        vert.std(), vert.max() - vert.min(), float(np.sqrt(np.mean(vert_d**2))),
        horiz.std(), horiz.max() - horiz.min(), float(np.sqrt(np.mean(horiz**2))),
        float(vert.std() / (horiz.std() + 1e-6)),
        *bands,
        vert_dom, horiz_dom,
        ac_peak, ac_lag,
        skew, kurt, float(np.percentile(mag, 10)), float(np.percentile(mag, 90)),
    ]
    return np.concatenate([base, np.array(extra, dtype=np.float64)])
