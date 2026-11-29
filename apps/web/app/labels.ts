"use client";

import jsQR from "jsqr";

export const LABEL_PREFIX = "memorycue:object:";

/** Decode a QR code from the current camera frame already drawn on the canvas. */
export function decodeLabelFromCanvas(canvas: HTMLCanvasElement): string | null {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || canvas.width === 0 || canvas.height === 0) {
    return null;
  }
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" });
  return result?.data ?? null;
}

export function drawVideoToCanvas(video: HTMLVideoElement, canvas: HTMLCanvasElement): boolean {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    return false;
  }
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return false;
  }
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return true;
}
