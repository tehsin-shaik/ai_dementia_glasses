"use client";

import { useEffect, useRef, useState } from "react";

import { decodeLabelFromCanvas, drawVideoToCanvas } from "./labels";
import { captureVideoFrame } from "./camera";
import { browserCameraSource, type Capture } from "./capture";
import { MemoryHudOverlay, MemoryHudState, ProactiveCue, QueryEvidence } from "./MemoryHud";
import type { VoiceLanguage } from "./voice";

export type CameraStatus =
  | "inactive"
  | "starting"
  | "active"
  | "captured"
  | "analysis-running"
  | "analysis-complete"
  | "saving"
  | "saved"
  | "error";

type GlassesSimulatorProps = {
  capturedFrame: File | null;
  capturedPreviewUrl: string | null;
  isAnalyzing: boolean;
  isSaving: boolean;
  analysisComplete: boolean;
  saved: boolean;
  onCapture: (capture: Capture) => void;
  onRetake: () => void;
  onAnalyze: () => void;
  onRecognize: (file: File) => void;
  onScanLabel: (label: string | null) => void;
  isRecognizing: boolean;
  recognitionEnabled?: boolean;
  remindersEnabled?: boolean;
  hudState: MemoryHudState;
  hudAnswer: string | null;
  hudError: string | null;
  hudEvidence: QueryEvidence[];
  language: VoiceLanguage;
  proactiveCue: ProactiveCue | null;
  proactiveCuesEnabled: boolean;
  onProactiveCuesChange: (enabled: boolean) => void;
  onProactiveCueVisibilityChange: (cue: ProactiveCue | null) => void;
  onDismissHud: () => void;
  onImagePreviewError: () => void;
};

type BaseCameraStatus = "inactive" | "starting" | "active" | "captured" | "error";

const preferredConstraints: MediaStreamConstraints = {
  video: {
    facingMode: "environment",
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
  audio: false,
};

const fallbackConstraints: MediaStreamConstraints = {
  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
  audio: false,
};

export function cameraErrorMessage(error: unknown): string {
  const name =
    error && typeof error === "object" && "name" in error
      ? String(error.name)
      : "";

  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera permission was denied. Allow camera access and try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found. Connect a camera and try again.";
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return "The camera could not be started. It may already be in use.";
  }
  if (name === "TypeError") {
    return "Camera access requires localhost or HTTPS.";
  }
  return "The camera could not be started. Check the browser permission and try again.";
}

function isPermissionError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("name" in error)) {
    return false;
  }
  return ["NotAllowedError", "SecurityError"].includes(String(error.name));
}

function statusLabel(status: CameraStatus): string {
  const labels: Record<CameraStatus, string> = {
    inactive: "Camera inactive",
    starting: "Starting camera...",
    active: "Camera active",
    captured: "Image captured",
    "analysis-running": "Analyzing captured image...",
    "analysis-complete": "Analysis ready for review",
    saving: "Saving memory...",
    saved: "Memory saved",
    error: "Camera error",
  };
  return labels[status];
}

function playReminderChime() {
  try {
    const AudioContextClass = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const now = context.currentTime;
    [0, 0.35].forEach((offset) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.3);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 0.32);
    });
    window.setTimeout(() => void context.close(), 1200);
  } catch {
    // Sound is a courtesy; browsers without audio or before a user gesture stay silent.
  }
}

export default function GlassesSimulator({
  capturedFrame,
  capturedPreviewUrl,
  isAnalyzing,
  isSaving,
  analysisComplete,
  saved,
  onCapture,
  onRetake,
  onAnalyze,
  onRecognize,
  onScanLabel,
  isRecognizing,
  recognitionEnabled = true,
  remindersEnabled = true,
  hudState,
  hudAnswer,
  hudError,
  hudEvidence,
  language,
  proactiveCue,
  proactiveCuesEnabled,
  onProactiveCuesChange,
  onProactiveCueVisibilityChange,
  onDismissHud,
  onImagePreviewError,
}: GlassesSimulatorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [baseStatus, setBaseStatus] = useState<BaseCameraStatus>("inactive");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isPageVisible, setIsPageVisible] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    if (!capturedFrame && baseStatus === "captured") {
      setBaseStatus(streamRef.current ? "active" : "inactive");
    }
  }, [baseStatus, capturedFrame]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  useEffect(() => {
    function handleVisibilityChange() {
      setIsPageVisible(document.visibilityState === "visible");
      setCurrentTime(Date.now());
    }

    handleVisibilityChange();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  useEffect(() => {
    if (!proactiveCue?.expires_at) {
      return;
    }
    const delay = Math.max(0, new Date(proactiveCue.expires_at).getTime() - Date.now());
    const timeoutId = window.setTimeout(() => setCurrentTime(Date.now()), delay + 10);
    return () => window.clearTimeout(timeoutId);
  }, [proactiveCue]);

  function stopActiveStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function effectiveStatus(): CameraStatus {
    if (cameraError) {
      return "error";
    }
    if (isSaving) {
      return "saving";
    }
    if (saved) {
      return "saved";
    }
    if (isAnalyzing) {
      return "analysis-running";
    }
    if (analysisComplete) {
      return "analysis-complete";
    }
    return baseStatus;
  }

  async function startCamera() {
    if (streamRef.current) {
      return;
    }

    setBaseStatus("starting");
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setBaseStatus("error");
      setCameraError("Camera access requires localhost or HTTPS.");
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(preferredConstraints);
      } catch (error) {
        if (isPermissionError(error)) {
          throw error;
        }
        stream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
      }

      streamRef.current = stream;
      if (!videoRef.current) {
        throw new Error("The camera preview is unavailable.");
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setBaseStatus("active");
    } catch (error) {
      stopActiveStream();
      setBaseStatus("error");
      setCameraError(cameraErrorMessage(error));
    }
  }

  function stopCamera() {
    stopActiveStream();
    setBaseStatus(capturedFrame ? "captured" : "inactive");
    setCameraError(null);
  }

  async function captureFrame() {
    if (!videoRef.current || !canvasRef.current) {
      setBaseStatus("error");
      setCameraError("The camera preview is unavailable.");
      return;
    }

    try {
      onCapture(await browserCameraSource(videoRef.current, canvasRef.current).capture());
      setBaseStatus("captured");
      setCameraError(null);
    } catch (error) {
      setBaseStatus("error");
      setCameraError(error instanceof Error ? error.message : "The camera image could not be captured.");
    }
  }

  function scanCurrentFrame() {
    if (!videoRef.current || !canvasRef.current) {
      setCameraError("The camera preview is unavailable.");
      return;
    }
    if (!drawVideoToCanvas(videoRef.current, canvasRef.current)) {
      setCameraError("The camera image could not be captured.");
      return;
    }
    setCameraError(null);
    onScanLabel(decodeLabelFromCanvas(canvasRef.current));
  }

  async function recognizeCurrentFrame() {
    if (!videoRef.current || !canvasRef.current) {
      setCameraError("The camera preview is unavailable.");
      return;
    }

    try {
      const frame = await captureVideoFrame(videoRef.current, canvasRef.current);
      onRecognize(frame);
      setCameraError(null);
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : "The camera image could not be captured.");
    }
  }

  function retakeFrame() {
    onRetake();
    setBaseStatus(streamRef.current ? "active" : "inactive");
    setCameraError(null);
  }

  const status = effectiveStatus();
  const isStarting = baseStatus === "starting";
  const isActive = baseStatus === "active";
  const isStreamActive = Boolean(streamRef.current);
  const showLivePreview = isActive || isStarting || isStreamActive;
  const hasFrame = Boolean(capturedFrame && capturedPreviewUrl);
  const visibleProactiveCue = (isStreamActive || remindersEnabled) && isPageVisible && hudState === "idle" && proactiveCue &&
    (!proactiveCue.expires_at || new Date(proactiveCue.expires_at).getTime() > currentTime)
    ? proactiveCue
    : null;

  useEffect(() => {
    onProactiveCueVisibilityChange(visibleProactiveCue);
  }, [onProactiveCueVisibilityChange, visibleProactiveCue]);

  useEffect(() => {
    return () => onProactiveCueVisibilityChange(null);
  }, [onProactiveCueVisibilityChange]);

  const alertCueId = visibleProactiveCue?.type === "schedule_due" ? visibleProactiveCue.id : null;
  useEffect(() => {
    if (!alertCueId || !remindersEnabled) return;
    playReminderChime();
    navigator.vibrate?.([200, 100, 200]);
  }, [alertCueId, remindersEnabled]);

  return (
    <section
      className={`camera-panel ${showLivePreview || hasFrame ? "is-on" : "is-off"}`}
      aria-labelledby="camera-heading"
    >
      {visibleProactiveCue && !isStreamActive && (
        <div
          className={`reminder-banner ${visibleProactiveCue.type === "schedule_due" ? "is-due" : ""}`}
          role={visibleProactiveCue.type === "schedule_due" ? "alert" : "status"}
          data-testid="reminder-banner"
        >
          <span className="reminder-banner-title">{visibleProactiveCue.title}</span>
          <span className="reminder-banner-message">{visibleProactiveCue.message}</span>
        </div>
      )}
      <div className="camera-panel-heading">
        <div>
          <p className="section-kicker">Glasses view</p>
          <h2 id="camera-heading">Camera</h2>
        </div>
        <span className={`camera-status camera-status-${status}`} role="status">
          <span className="status-dot" aria-hidden="true" />
          {statusLabel(status)}
        </span>
      </div>

      <div className="camera-view" data-camera-active={showLivePreview}>
        {showLivePreview ? (
          <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" />
        ) : (
          <div className="camera-placeholder">
            <span className="camera-placeholder-lens" aria-hidden="true" />
            <p>Save a moment, or check who is in front of you.</p>
            {!hasFrame && (
              <button
                className="primary-button camera-start-button"
                type="button"
                onClick={() => void startCamera()}
                disabled={isStarting}
              >
                {isStarting ? "Starting camera..." : "Start camera"}
              </button>
            )}
          </div>
        )}
        {isStreamActive && (
          <MemoryHudOverlay
            state={hudState}
            answer={hudAnswer}
            error={hudError}
            evidence={hudEvidence}
            language={language}
            proactiveCue={visibleProactiveCue}
            onDismiss={onDismissHud}
          />
        )}
      </div>
      <canvas ref={canvasRef} className="camera-canvas" aria-hidden="true" />

      {(isStreamActive || hasFrame) && (
        <div className="camera-controls">
          {isActive && (
            <button className="primary-button" type="button" onClick={() => void captureFrame()} disabled={isRecognizing}>
              Capture image
            </button>
          )}
          {isActive && recognitionEnabled && (
            <button
              className="secondary-button"
              type="button"
              onClick={() => void recognizeCurrentFrame()}
              disabled={isRecognizing}
            >
              {isRecognizing ? "Checking..." : "Who is this?"}
            </button>
          )}
          {isActive && recognitionEnabled && (
            <button className="secondary-button" type="button" onClick={scanCurrentFrame} disabled={isRecognizing}>
              What is this?
            </button>
          )}
          {hasFrame && (
            <>
              <button className="secondary-button" type="button" onClick={retakeFrame} disabled={isAnalyzing || isSaving}>
                Retake
              </button>
              <button className="primary-button" type="button" onClick={onAnalyze} disabled={isAnalyzing || isSaving}>
                {isAnalyzing ? "Analyzing..." : "Analyze with AI"}
              </button>
            </>
          )}
          {isStreamActive && (
            <button className="text-button" type="button" onClick={stopCamera} disabled={isAnalyzing || isSaving || isRecognizing}>
              Stop camera
            </button>
          )}
        </div>
      )}

      {isStreamActive && (
        <div className="camera-options">
          <p className="camera-helper">
            Nothing is saved until you review it. <strong>Who is this?</strong> checks faces a caregiver enrolled for
            this profile.
          </p>
          <label className="hud-proactive-toggle">
            <input
              type="checkbox"
              checked={proactiveCuesEnabled}
              onChange={(event) => onProactiveCuesChange(event.target.checked)}
            />
            <span>Optional cues</span>
          </label>
        </div>
      )}

      {hasFrame && (
        <div className="captured-frame">
          <div>
            <p className="captured-frame-label">Captured image</p>
            <p className="captured-frame-name">{capturedFrame?.name}</p>
          </div>
          <img
            src={capturedPreviewUrl ?? undefined}
            alt="Captured camera image"
            onError={(event) => {
              event.currentTarget.hidden = true;
              onImagePreviewError();
            }}
          />
        </div>
      )}

      {cameraError && <p className="camera-error" role="alert">{cameraError}</p>}
    </section>
  );
}
