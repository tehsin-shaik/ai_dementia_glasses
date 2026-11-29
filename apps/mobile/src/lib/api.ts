import Constants from "expo-constants";
import { Platform } from "react-native";

export const USER_ID_HEADER = "X-MemoryCue-User-Id";
export const DEMO_PROFILES = [
  { id: 1, name: "Alex" },
  { id: 2, name: "Jordan" },
] as const;

export type Language = "en" | "ar";

/** The API host: EXPO_PUBLIC_API_URL if set, otherwise the laptop that serves the dev bundle. */
export function apiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, "");
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (host && Platform.OS !== "web") return `http://${host}:8000`;
  return "http://localhost:8000";
}

export async function memoryCueFetch(path: string, userId: number, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(USER_ID_HEADER, String(userId));
  return fetch(`${apiUrl()}${path}`, { ...init, headers });
}

export async function postJson<T>(path: string, userId: number, body: unknown): Promise<T> {
  const response = await memoryCueFetch(path, userId, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Request failed (${response.status}).`);
  return (await response.json()) as T;
}

export async function getJson<T>(path: string, userId: number): Promise<T> {
  const response = await memoryCueFetch(path, userId);
  if (!response.ok) throw new Error(`Request failed (${response.status}).`);
  return (await response.json()) as T;
}

export type QueryEvidence = { source_id: string; label: string; detail: string };
export type QueryResponse = { answer: string; intent: string; source_ids: string[]; evidence: QueryEvidence[]; language: Language };
export type GlassesModule = { key: string; name: string; description: string; availability: "browser" | "phone" | "simulated"; enabled: boolean };
export type Contact = { id: number; name: string; relationship: string; phone: string };
export type ProactiveCue = { id: string; type: string; title: string; message: string; priority: number; source_ids: string[]; expires_at: string | null };
export type RecognitionResponse = { recognized: boolean; answer: string; name?: string | null; relationship?: string | null };
export type ObjectScanResponse = { recognized: boolean; answer: string };
export type ScheduleItem = { id: number; title: string; scheduled_at: string };

export type Person = { id: number; name: string; relationship: string; phone: string | null };
export type MemoryListItem = {
  id: number;
  timestamp: string;
  location: string;
  description: string;
  image_url: string | null;
  title: string | null;
  episode_id: number | null;
  episode_title: string | null;
};

/** Absolute URL for an image the API serves under /api/media. */
export function mediaUrl(path: string | null): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : `${apiUrl()}${path}`;
}
