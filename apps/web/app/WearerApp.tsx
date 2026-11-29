"use client";

import { ChangeEvent, FormEvent, SyntheticEvent, useCallback, useEffect, useRef, useState } from "react";
import GlassesSimulator from "./GlassesSimulator";
import { formatRecordedAt, MemoryHudState, ProactiveCue, QueryEvidence } from "./MemoryHud";
import { memoryCueFetch } from "./api";
import { observationFormData, type Capture } from "./capture";
import RewindPanel from "./RewindPanel";
import SiteNav from "./SiteNav";
import {
  isSpeechOutputSupported,
  isVoiceActive,
  isVoiceInputSupported,
  speak,
  speechInputMessage,
  startSpeechInput,
  stopSpeaking,
  type SpeechInputSession,
  VoiceLanguage,
  type VoicePhase,
} from "./voice";

type QueryResult = {
  answer: string;
  intent: string;
  source_ids: string[];
  evidence: QueryEvidence[];
  language: VoiceLanguage;
};


const QUESTION_VOICE_STATUS: Record<VoiceLanguage, Partial<Record<VoicePhase, string>>> = {
  en: {
    requesting: "Waiting for microphone permission...",
    listening: "Microphone on. Ask one question.",
    processing: "Processing what you said...",
  },
  ar: {
    requesting: "بانتظار إذن الميكروفون...",
    listening: "الميكروفون يعمل. اطرح سؤالًا واحدًا.",
    processing: "جارٍ فهم ما قلته...",
  },
};

const ASK_COPY = {
  en: {
    heading: "Ask MemoryCue",
    label: "Ask a supported memory question",
    placeholder: "Where are my keys?",
    ask: "Ask",
    asking: "Asking...",
    voice: "Ask by voice",
    stopVoice: "Stop listening",
    heard: (transcript: string) => `Heard: “${transcript}”`,
    noVoice: "Voice input is not available in this browser. Type your question instead.",
    examples: "Try asking",
    speakAnswers: "Speak answers",
    answer: "Answer",
    empty: "Ask a question and the answer will appear here.",
    loading: "Looking that up...",
    sources: "From your saved records",
    corrected: "Caregiver corrected",
    noSources: "No saved record matches this. MemoryCue does not guess about your life.",
    suggestions: [
      "What was I doing?",
      "What was I doing at 10 AM?",
      "Where are my keys?",
      "Who is Sarah?",
      "What am I doing today?",
    ],
  },
  ar: {
    heading: "اسأل MemoryCue",
    label: "اطرح سؤالًا عن ذاكرتك",
    placeholder: "أين مفاتيحي؟",
    ask: "اسأل",
    asking: "جارٍ السؤال...",
    voice: "اسأل بالصوت",
    stopVoice: "أوقف الاستماع",
    heard: (transcript: string) => `سمعت: «${transcript}»`,
    noVoice: "الإدخال الصوتي غير متاح في هذا المتصفح. اكتب سؤالك بدلًا من ذلك.",
    examples: "جرّب أن تسأل",
    speakAnswers: "نطق الإجابات",
    answer: "الإجابة",
    empty: "اطرح سؤالًا وستظهر الإجابة هنا.",
    loading: "أبحث عن ذلك...",
    sources: "من سجلاتك المحفوظة",
    corrected: "صحّحه مقدّم الرعاية",
    noSources: "لا يوجد سجل محفوظ يطابق ذلك. MemoryCue لا يخمّن عن حياتك.",
    suggestions: [
      "ماذا كنت أفعل؟",
      "ماذا كنت أفعل الساعة 10 صباحًا؟",
      "أين مفاتيحي؟",
      "من هي سارة؟",
      "ما هو جدولي اليوم؟",
    ],
  },
} as const;

type FaceRecognitionResult = {
  recognized: boolean;
  person_id: number | null;
  name: string | null;
  relationship: string | null;
  confidence: number;
  outcome?: string;
};

const FACE_UNKNOWN_MESSAGES: Record<string, string> = {
  no_face: "I couldn't see a face clearly. Try again facing the person.",
  multiple_faces: "I can see more than one face. Point the camera at one person.",
  no_enrollment: "No faces have been enrolled by a caregiver yet.",
  ambiguous: "I'm not sure who this is, so I won't guess.",
  low_confidence: "I couldn't match this person to an enrolled face.",
};

type DetectedObject = {
  name: string;
  location: string | null;
  confidence: number | null;
};

type VisionAnalysis = {
  description: string;
  location: string | null;
  activity: string | null;
  objects: DetectedObject[];
};

type MemoryImageSource = "upload" | "camera" | null;

const MIN_PREFILL_OBJECT_CONFIDENCE = 0.6;

function isConfidentObject(object: DetectedObject): boolean {
  return object.confidence === null || object.confidence >= MIN_PREFILL_OBJECT_CONFIDENCE;
}

type ApiError = {
  detail?: string;
};

type CuePresentationAttempt = {
  key: string;
  presentationId: string;
  attempts: number;
  status: "idle" | "pending" | "acknowledged" | "failed";
  retryTimer: number | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const DEMO_PROFILES = [
  { id: 1, name: "Alex" },
  { id: 2, name: "Jordan" },
] as const;
const DEMO_IMAGES = [
  { path: "/demo-assets/keys-on-table.jpg", name: "keys-on-table.jpg", label: "Keys on a table" },
  { path: "/demo-assets/tea-in-kitchen.jpg", name: "tea-in-kitchen.jpg", label: "Tea in the kitchen" },
  { path: "/demo-assets/reading-at-home.jpg", name: "reading-at-home.jpg", label: "Reading at home" },
] as const;

function localDateTimeValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => null)) as ApiError | null;
  return typeof payload?.detail === "string" ? payload.detail : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function parseEvidence(payload: unknown): QueryEvidence[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  return payload.flatMap((item) => {
    if (
      !isRecord(item) ||
      typeof item.source_id !== "string" ||
      typeof item.label !== "string" ||
      typeof item.detail !== "string" ||
      (item.recorded_at !== null && typeof item.recorded_at !== "string")
    ) {
      return [];
    }
    return [
      {
        source_id: item.source_id,
        label: item.label,
        detail: item.detail,
        recorded_at: (item.recorded_at as string | null) ?? null,
        image_url: typeof item.image_url === "string" ? item.image_url : null,
        corrected_at: typeof item.corrected_at === "string" ? item.corrected_at : null,
        corrected_by: typeof item.corrected_by === "string" ? item.corrected_by : null,
      },
    ];
  });
}

function parseQueryResult(payload: unknown): QueryResult {
  if (
    !isRecord(payload) ||
    typeof payload.answer !== "string" ||
    typeof payload.intent !== "string" ||
    !Array.isArray(payload.source_ids) ||
    !payload.source_ids.every((sourceId) => typeof sourceId === "string")
  ) {
    throw new Error("The question returned an invalid response.");
  }
  return {
    answer: payload.answer,
    intent: payload.intent,
    source_ids: payload.source_ids,
    evidence: parseEvidence(payload.evidence),
    language: payload.language === "ar" ? "ar" : "en",
  };
}

function parseFaceRecognitionResult(payload: unknown): FaceRecognitionResult {
  if (
    !isRecord(payload) ||
    typeof payload.recognized !== "boolean" ||
    (payload.person_id !== null && typeof payload.person_id !== "number") ||
    (payload.name !== null && typeof payload.name !== "string") ||
    (payload.relationship !== null && typeof payload.relationship !== "string") ||
    typeof payload.confidence !== "number" ||
    payload.confidence < 0 ||
    payload.confidence > 1
  ) {
    throw new Error("The person check returned an invalid response.");
  }
  return payload as FaceRecognitionResult;
}

function parseVisionAnalysis(payload: unknown): VisionAnalysis {
  if (!isRecord(payload) || typeof payload.description !== "string" || !Array.isArray(payload.objects)) {
    throw new Error("The image analysis returned an invalid response.");
  }

  const objects = payload.objects;
  if (
    !objects.every(
      (object) =>
        isRecord(object) &&
        typeof object.name === "string" &&
        (object.location === null || typeof object.location === "string") &&
        (object.confidence === null || typeof object.confidence === "number"),
    )
  ) {
    throw new Error("The image analysis returned an invalid response.");
  }

  const { description, location, activity } = payload;
  if (
    (location !== null && typeof location !== "string") ||
    (activity !== null && typeof activity !== "string")
  ) {
    throw new Error("The image analysis returned an invalid response.");
  }

  return {
    description,
    location: location as string | null,
    activity: activity as string | null,
    objects: objects as DetectedObject[],
  };
}

function parseSavedMemory(payload: unknown): { location: string; object_observation_id: number | null } {
  if (
    !isRecord(payload) ||
    typeof payload.location !== "string" ||
    (payload.object_observation_id !== null && typeof payload.object_observation_id !== "number")
  ) {
    throw new Error("The memory save returned an invalid response.");
  }
  return {
    location: payload.location,
    object_observation_id: payload.object_observation_id,
  };
}

type GlassesModule = {
  key: string;
  name: string;
  availability: "browser" | "phone" | "simulated";
  enabled: boolean;
};

function parseGlassesModules(payload: unknown): GlassesModule[] {
  if (!Array.isArray(payload)) return [];
  return payload.flatMap((item) => {
    if (
      typeof item !== "object" ||
      item === null ||
      typeof (item as GlassesModule).key !== "string" ||
      typeof (item as GlassesModule).name !== "string" ||
      typeof (item as GlassesModule).enabled !== "boolean"
    ) {
      return [];
    }
    const module = item as GlassesModule;
    return [{ key: module.key, name: module.name, availability: module.availability, enabled: module.enabled }];
  });
}

type Contact = { id: number; name: string; relationship: string; phone: string };

function parseContacts(payload: unknown): Contact[] {
  if (
    !Array.isArray(payload) ||
    !payload.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "number" &&
        typeof item.name === "string" &&
        typeof item.relationship === "string" &&
        typeof item.phone === "string",
    )
  ) {
    return [];
  }
  return payload as Contact[];
}

function parseProactiveCues(payload: unknown): ProactiveCue[] {
  if (!isRecord(payload) || !Array.isArray(payload.cues)) {
    throw new Error("The proactive cue response was invalid.");
  }
  if (
    !payload.cues.every(
      (cue) =>
        isRecord(cue) &&
        typeof cue.id === "string" &&
        ["schedule_upcoming", "schedule_due", "recognized_person", "important_object"].includes(String(cue.type)) &&
        typeof cue.title === "string" &&
        typeof cue.message === "string" &&
        typeof cue.priority === "number" &&
        Array.isArray(cue.source_ids) &&
        cue.source_ids.every((sourceId) => typeof sourceId === "string") &&
        (cue.expires_at === null || typeof cue.expires_at === "string"),
    )
  ) {
    throw new Error("The proactive cue response was invalid.");
  }
  return payload.cues as ProactiveCue[];
}

function uniqueSources(evidence: QueryEvidence[]): QueryEvidence[] {
  const seen = new Set<string>();
  return evidence.filter((item) => {
    const key = `${item.detail}|${item.recorded_at ?? ""}|${item.corrected_at ?? ""}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function cueIsUnexpired(cue: ProactiveCue, now = Date.now()): boolean {
  return !cue.expires_at || new Date(cue.expires_at).getTime() > now;
}

export default function WearerApp() {
  const [activeUserId, setActiveUserId] = useState<number>(DEMO_PROFILES[0].id);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<QueryResult | null>(null);
  const [hudState, setHudState] = useState<MemoryHudState>("idle");
  const [hudAnswer, setHudAnswer] = useState<string | null>(null);
  const [hudError, setHudError] = useState<string | null>(null);
  const [hudEvidence, setHudEvidence] = useState<QueryEvidence[]>([]);
  const [language, setLanguage] = useState<VoiceLanguage>("en");
  const [voiceActive, setVoiceActive] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakAnswers, setSpeakAnswers] = useState(true);
  const [voiceInputSupported, setVoiceInputSupported] = useState(false);
  const [speechOutputSupported, setSpeechOutputSupported] = useState(false);
  const [isRecognizingFace, setIsRecognizingFace] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [memoryImage, setMemoryImage] = useState<File | null>(null);
  const [memoryImageSource, setMemoryImageSource] = useState<MemoryImageSource>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [memoryTimestamp, setMemoryTimestamp] = useState("");
  const [memoryLocation, setMemoryLocation] = useState("");
  const [memoryActivity, setMemoryActivity] = useState("");
  const [memoryDescription, setMemoryDescription] = useState("");
  const [memoryObjectName, setMemoryObjectName] = useState("");
  const [visionAnalysis, setVisionAnalysis] = useState<VisionAnalysis | null>(null);
  const [visionMessage, setVisionMessage] = useState<string | null>(null);
  const [visionError, setVisionError] = useState(false);
  const [isAnalyzingVision, setIsAnalyzingVision] = useState(false);
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [cameraSaved, setCameraSaved] = useState(false);
  const [captureObservationId, setCaptureObservationId] = useState<number | null>(null);
  const [isRecordingCapture, setIsRecordingCapture] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [proactiveCuesEnabled, setProactiveCuesEnabled] = useState(true);
  const [proactiveCue, setProactiveCue] = useState<ProactiveCue | null>(null);
  const [glassesModules, setGlassesModules] = useState<GlassesModule[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [proactiveRefreshToken, setProactiveRefreshToken] = useState(0);
  const [rewindRefreshToken, setRewindRefreshToken] = useState(0);
  const hudRequestRef = useRef(0);
  const captureRequestRef = useRef(0);
  const queryRequestRef = useRef(0);
  const analysisRequestRef = useRef(0);
  const profileVersionRef = useRef(0);
  const proactiveRequestRef = useRef(0);
  const dismissedCueKeysRef = useRef<Set<string>>(new Set());
  const activeUserIdRef = useRef(activeUserId);
  const proactiveCuesEnabledRef = useRef(proactiveCuesEnabled);
  const proactiveCueRef = useRef<ProactiveCue | null>(proactiveCue);
  const visibleProactiveCueRef = useRef<ProactiveCue | null>(null);
  const cuePresentationRef = useRef<CuePresentationAttempt | null>(null);
  const speechSessionRef = useRef<SpeechInputSession | null>(null);
  const speechTurnRef = useRef(0);
  const languageRef = useRef(language);
  const speakAnswersRef = useRef(speakAnswers);

  languageRef.current = language;
  speakAnswersRef.current = speakAnswers;

  activeUserIdRef.current = activeUserId;
  proactiveCuesEnabledRef.current = proactiveCuesEnabled;
  proactiveCueRef.current = proactiveCue;

  const askCopy = ASK_COPY[language];
  const answerSources = result ? uniqueSources(result.evidence) : [];
  const askDirection = language === "ar" ? "rtl" : "ltr";
  const questionVoiceActive = voiceActive && isVoiceActive(voicePhase);
  let questionVoiceStatus: string | null = null;
  if (voiceActive) {
    if (voicePhase === "transcript" && voiceTranscript) {
      questionVoiceStatus = askCopy.heard(voiceTranscript);
    } else if (voicePhase === "error") {
      questionVoiceStatus = voiceError;
    } else {
      questionVoiceStatus = QUESTION_VOICE_STATUS[language][voicePhase] ?? null;
    }
  } else if (!voiceInputSupported) {
    questionVoiceStatus = askCopy.noVoice;
  }

  const activeProfile = DEMO_PROFILES.find((profile) => profile.id === activeUserId) ?? DEMO_PROFILES[0];

  useEffect(() => {
    setMemoryTimestamp(localDateTimeValue(new Date()));
  }, [activeUserId]);

  useEffect(() => {
    const controller = new AbortController();
    setGlassesModules([]);
    (async () => {
      try {
        const response = await memoryCueFetch(`${API_URL}/api/modules`, activeUserId, { signal: controller.signal });
        if (!response.ok) return;
        const modules = parseGlassesModules(await response.json());
        if (!controller.signal.aborted) {
          setGlassesModules(modules);
        }
      } catch {
        // The module strip is optional; asking still works without it.
      }
    })();
    return () => controller.abort();
  }, [activeUserId]);

  const enabledModules = glassesModules.filter((module) => module.enabled);
  const moduleOn = (key: string) => glassesModules.length === 0 || enabledModules.some((module) => module.key === key);
  const callsEnabled = moduleOn("calls");

  useEffect(() => {
    const controller = new AbortController();
    setContacts([]);
    if (!callsEnabled) return () => controller.abort();
    (async () => {
      try {
        const response = await memoryCueFetch(`${API_URL}/api/contacts`, activeUserId, { signal: controller.signal });
        if (!response.ok) return;
        const parsed = parseContacts(await response.json());
        if (!controller.signal.aborted) {
          setContacts(parsed);
        }
      } catch {
        // Calls are optional; the rest of the page works without the list.
      }
    })();
    return () => controller.abort();
  }, [activeUserId, callsEnabled]);

  useEffect(() => {
    setVoiceInputSupported(isVoiceInputSupported());
    setSpeechOutputSupported(isSpeechOutputSupported());
    return () => {
      speechSessionRef.current?.cancel();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const requestGeneration = proactiveRequestRef.current + 1;
    proactiveRequestRef.current = requestGeneration;
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    const controller = new AbortController();

    if (!proactiveCuesEnabled) {
      setProactiveCue(null);
      return () => {
        controller.abort();
        proactiveRequestRef.current += 1;
      };
    }

    async function pollForCue() {
      try {
        const response = await memoryCueFetch(`${API_URL}/api/cues`, requestUserId, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const nextCue = parseProactiveCues(await response.json())[0] ?? null;
        if (
          proactiveRequestRef.current !== requestGeneration ||
          profileVersionRef.current !== requestProfileVersion
        ) {
          return;
        }
        const cueKey = nextCue ? `${requestUserId}:${nextCue.id}` : null;
        const availableCue = cueKey && dismissedCueKeysRef.current.has(cueKey) ? null : nextCue;
        setProactiveCue((currentCue) => {
          if (availableCue) {
            return availableCue;
          }
          return currentCue && cueIsUnexpired(currentCue) ? currentCue : null;
        });
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }
        // Proactive polling is best-effort and should not interrupt manual cues.
      }
    }

    void pollForCue();
    const intervalId = window.setInterval(() => void pollForCue(), 45_000);
    return () => {
      window.clearInterval(intervalId);
      controller.abort();
      proactiveRequestRef.current += 1;
    };
  }, [activeUserId, proactiveCuesEnabled, proactiveRefreshToken]);

  useEffect(() => {
    if (!proactiveCue?.expires_at) {
      return;
    }
    const cueId = proactiveCue.id;
    const delay = Math.max(0, new Date(proactiveCue.expires_at).getTime() - Date.now());
    const timeoutId = window.setTimeout(() => {
      setProactiveCue((currentCue) => currentCue?.id === cueId ? null : currentCue);
    }, delay + 10);
    function clearExpiredCueAfterVisibilityChange() {
      if (document.visibilityState === "visible") {
        setProactiveCue((currentCue) =>
          currentCue && cueIsUnexpired(currentCue) ? currentCue : null,
        );
      }
    }
    document.addEventListener("visibilitychange", clearExpiredCueAfterVisibilityChange);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", clearExpiredCueAfterVisibilityChange);
    };
  }, [proactiveCue]);

  useEffect(() => {
    return () => {
      const retryTimer = cuePresentationRef.current?.retryTimer;
      if (retryTimer !== null && retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
    };
  }, []);

  const handleProactiveCueVisibilityChange = useCallback((cue: ProactiveCue | null) => {
    visibleProactiveCueRef.current = cue;
    if (!cue) {
      if (!proactiveCueRef.current) {
        const retryTimer = cuePresentationRef.current?.retryTimer;
        if (retryTimer !== null && retryTimer !== undefined) {
          window.clearTimeout(retryTimer);
        }
        cuePresentationRef.current = null;
      }
      return;
    }

    const requestUserId = activeUserIdRef.current;
    const requestProfileVersion = profileVersionRef.current;
    const key = `${requestUserId}:${cue.id}`;
    let attempt = cuePresentationRef.current;
    if (!attempt || attempt.key !== key) {
      if (attempt?.retryTimer !== null && attempt?.retryTimer !== undefined) {
        window.clearTimeout(attempt.retryTimer);
      }
      attempt = {
        key,
        presentationId: crypto.randomUUID(),
        attempts: 0,
        status: "idle",
        retryTimer: null,
      };
      cuePresentationRef.current = attempt;
    }
    const presentationAttempt = attempt;
    const cueToAcknowledge = cue;

    async function acknowledgeVisibleCue() {
      const visibleCue = visibleProactiveCueRef.current;
      if (
        cuePresentationRef.current !== presentationAttempt ||
        presentationAttempt.status === "pending" ||
        presentationAttempt.status === "acknowledged" ||
        presentationAttempt.status === "failed" ||
        presentationAttempt.attempts >= 2 ||
        activeUserIdRef.current !== requestUserId ||
        profileVersionRef.current !== requestProfileVersion ||
        !proactiveCuesEnabledRef.current ||
        document.visibilityState !== "visible" ||
        visibleCue?.id !== cueToAcknowledge.id ||
        proactiveCueRef.current?.id !== cueToAcknowledge.id ||
        !cueIsUnexpired(cueToAcknowledge)
      ) {
        return;
      }

      presentationAttempt.status = "pending";
      presentationAttempt.attempts += 1;
      try {
        const response = await memoryCueFetch(`${API_URL}/api/cues/present`, requestUserId, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cue_id: cueToAcknowledge.id, presentation_id: presentationAttempt.presentationId }),
        });
        if (!response.ok) {
          const requestError = new Error("The proactive cue presentation could not be acknowledged.");
          Object.assign(requestError, { status: response.status });
          throw requestError;
        }
        if (cuePresentationRef.current === presentationAttempt) {
          presentationAttempt.status = "acknowledged";
        }
      } catch (requestError) {
        if (cuePresentationRef.current !== presentationAttempt) {
          return;
        }
        const status = isRecord(requestError) && typeof requestError.status === "number"
          ? requestError.status
          : null;
        if (presentationAttempt.attempts < 2 && (status === null || status >= 500)) {
          presentationAttempt.status = "idle";
          presentationAttempt.retryTimer = window.setTimeout(() => {
            presentationAttempt.retryTimer = null;
            void acknowledgeVisibleCue();
          }, 750);
        } else {
          presentationAttempt.status = "failed";
        }
      }
    }

    void acknowledgeVisibleCue();
  }, []);

  function clearProactiveCue() {
    setProactiveCue(null);
  }

  async function dismissProactiveCue(cue: ProactiveCue) {
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    const cueKey = `${requestUserId}:${cue.id}`;
    dismissedCueKeysRef.current.add(cueKey);
    try {
      const response = await memoryCueFetch(
        `${API_URL}/api/cues/${encodeURIComponent(cue.id)}/dismiss`,
        requestUserId,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error("The proactive cue could not be dismissed.");
      }
    } catch (requestError) {
      dismissedCueKeysRef.current.delete(cueKey);
      if (profileVersionRef.current === requestProfileVersion) {
        setError(requestError instanceof Error ? requestError.message : "The proactive cue could not be dismissed.");
      }
    }
  }

  function clearHud() {
    hudRequestRef.current += 1;
    setHudState("idle");
    setHudAnswer(null);
    setHudError(null);
    setHudEvidence([]);
    stopSpeaking();
    clearProactiveCue();
  }

  function dismissHud() {
    const cue = proactiveCue;
    clearHud();
    if (cue) {
      void dismissProactiveCue(cue);
    }
  }

  async function askQuestion(value = question) {
    const trimmedQuestion = value.trim();
    if (!trimmedQuestion) {
      return;
    }
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    const queryRequestId = queryRequestRef.current + 1;
    const hudRequestId = hudRequestRef.current + 1;
    queryRequestRef.current = queryRequestId;
    hudRequestRef.current = hudRequestId;
    clearProactiveCue();
    stopSpeaking();
    setQuestion(trimmedQuestion);
    setResult(null);
    setIsLoading(true);
    setQueryError(null);
    setHudState("querying");
    setHudAnswer(null);
    setHudError(null);
    setHudEvidence([]);

    try {
      const response = await memoryCueFetch(`${API_URL}/api/query`, requestUserId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmedQuestion, language }),
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "The question could not be answered."));
      }
      const queryResult = parseQueryResult(await response.json());
      if (profileVersionRef.current !== requestProfileVersion || queryRequestRef.current !== queryRequestId) {
        return;
      }
      setResult(queryResult);
      if (hudRequestRef.current === hudRequestId) {
        setHudAnswer(queryResult.answer);
        setHudEvidence(queryResult.evidence);
        setHudState(queryResult.intent === "unknown" ? "unknown" : "result");
      }
      if (speakAnswersRef.current) {
        speak(queryResult.answer, queryResult.language);
      }
    } catch (requestError) {
      if (profileVersionRef.current !== requestProfileVersion || queryRequestRef.current !== queryRequestId) {
        return;
      }
      const message = requestError instanceof Error ? requestError.message : "Something went wrong.";
      setQueryError(message);
      if (hudRequestRef.current === hudRequestId) {
        setHudError(message);
        setHudState("error");
      }
    } finally {
      if (profileVersionRef.current === requestProfileVersion && queryRequestRef.current === queryRequestId) {
        setIsLoading(false);
      }
    }
  }

  function cancelVoice() {
    speechTurnRef.current += 1;
    speechSessionRef.current?.cancel();
    speechSessionRef.current = null;
    setVoiceActive(false);
    setVoicePhase("idle");
    setVoiceTranscript(null);
    setVoiceError(null);
  }

  function startVoice() {
    cancelVoice();
    stopSpeaking();
    const turn = speechTurnRef.current;
    const isCurrentTurn = () => speechTurnRef.current === turn;
    setVoiceActive(true);
    const session = startSpeechInput(languageRef.current, {
      onPhase: (phase) => {
        if (isCurrentTurn()) {
          setVoicePhase(phase);
        }
      },
      onTranscript: (transcript) => {
        if (!isCurrentTurn()) {
          return;
        }
        setVoiceTranscript(transcript);
        setVoicePhase("transcript");
        void askQuestion(transcript);
      },
      onError: (speechError) => {
        if (!isCurrentTurn()) {
          return;
        }
        const message = speechInputMessage(speechError);
        setVoiceError(message);
        setVoicePhase("error");
      },
      onEnd: () => {
        if (isCurrentTurn()) {
          speechSessionRef.current = null;
        }
      },
    });
    if (session === null) {
      setVoiceInputSupported(false);
      setVoiceActive(false);
      setVoicePhase("idle");
      return;
    }
    speechSessionRef.current = session;
  }

  function changeLanguage(next: VoiceLanguage) {
    cancelVoice();
    stopSpeaking();
    setLanguage(next);
  }

  async function recognizePerson(file: File) {
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    const hudRequestId = hudRequestRef.current + 1;
    hudRequestRef.current = hudRequestId;
    setIsRecognizingFace(true);
    setHudState("querying");
    setHudAnswer(null);
    setHudError(null);

    const formData = new FormData();
    formData.append("image", file);
    try {
      const response = await memoryCueFetch(`${API_URL}/api/face/recognize`, requestUserId, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "The person could not be checked."));
      }
      const recognition = parseFaceRecognitionResult(await response.json());
      if (
        profileVersionRef.current !== requestProfileVersion ||
        hudRequestRef.current !== hudRequestId
      ) {
        return;
      }
      if (recognition.recognized && recognition.name && recognition.relationship) {
        setHudAnswer(`${recognition.name}\nYour ${recognition.relationship.toLowerCase()}`);
        setHudState("result");
        setProactiveRefreshToken((token) => token + 1);
      } else {
        setHudAnswer(
          FACE_UNKNOWN_MESSAGES[recognition.outcome ?? ""] ?? FACE_UNKNOWN_MESSAGES.low_confidence,
        );
        setHudState("unknown");
      }
    } catch (requestError) {
      if (
        profileVersionRef.current === requestProfileVersion &&
        hudRequestRef.current === hudRequestId
      ) {
        setHudError(requestError instanceof Error ? requestError.message : "The person could not be checked.");
        setHudState("error");
      }
    } finally {
      if (profileVersionRef.current === requestProfileVersion) {
        setIsRecognizingFace(false);
      }
    }
  }

  async function saveMemory() {
    if (!memoryImage) {
      setError("Upload or capture an image before saving a memory.");
      return;
    }
    if (!memoryTimestamp || !memoryLocation.trim() || !memoryDescription.trim()) {
      setError("Time, location, and description are required.");
      return;
    }

    setIsSavingMemory(true);
    setError(null);
    setSaveMessage(null);
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    const formData = new FormData();
    if (memoryImageSource === "camera" && captureObservationId !== null) {
      formData.append("observation_id", String(captureObservationId));
    } else {
      formData.append("image", memoryImage);
      formData.append("source", memoryImageSource === "camera" ? "browser_camera" : "uploaded_image");
    }
    formData.append("timestamp", memoryTimestamp);
    formData.append("location", memoryLocation);
    formData.append("description", memoryDescription);
    if (memoryActivity.trim()) {
      formData.append("activity", memoryActivity);
    }
    if (memoryObjectName.trim()) {
      formData.append("object_name", memoryObjectName);
    }

    try {
      const response = await memoryCueFetch(`${API_URL}/api/memories`, requestUserId, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "The memory could not be saved."));
      }
      const savedMemory = parseSavedMemory(await response.json());
      if (profileVersionRef.current !== requestProfileVersion) {
        return;
      }
      setSaveMessage(
        savedMemory.object_observation_id
          ? `Memory saved. ${memoryObjectName.trim()} was recorded at ${savedMemory.location}.`
          : "Memory saved.",
      );
      if (memoryImageSource === "camera") {
        setCameraSaved(true);
      }
      setRewindRefreshToken((token) => token + 1);
    } catch (requestError) {
      if (profileVersionRef.current === requestProfileVersion) {
        setError(requestError instanceof Error ? requestError.message : "The memory could not be saved.");
      }
    } finally {
      if (profileVersionRef.current === requestProfileVersion) {
        setIsSavingMemory(false);
      }
    }
  }

  async function analyzeImage() {
    if (!memoryImage) {
      setVisionError(true);
      setVisionMessage("Choose an image before asking MemoryCue to analyze it.");
      return;
    }

    setIsAnalyzingVision(true);
    setVisionError(false);
    setVisionMessage(null);
    setError(null);
    setSaveMessage(null);
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    const analysisRequestId = analysisRequestRef.current + 1;
    analysisRequestRef.current = analysisRequestId;
    const isCurrentAnalysis = () =>
      profileVersionRef.current === requestProfileVersion && analysisRequestRef.current === analysisRequestId;
    const formData = new FormData();
    formData.append("image", memoryImage);

    try {
      const response = await memoryCueFetch(`${API_URL}/api/vision/analyze`, requestUserId, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, "The image could not be analyzed."));
      }

      const analysis = parseVisionAnalysis(await response.json());
      if (!isCurrentAnalysis()) {
        return;
      }
      setVisionAnalysis(analysis);
      setCameraSaved(false);
      setMemoryLocation(analysis.location ?? "");
      setMemoryActivity(analysis.activity ?? "");
      setMemoryDescription(analysis.description);
      setMemoryObjectName(analysis.objects.find(isConfidentObject)?.name ?? "");
      setVisionMessage("AI suggestions added below. Review or edit them before saving.");
    } catch (requestError) {
      if (isCurrentAnalysis()) {
        setVisionError(true);
        setVisionMessage(
          `${requestError instanceof Error ? requestError.message : "The image could not be analyzed."} You can still complete the form manually.`,
        );
      }
    } finally {
      if (isCurrentAnalysis()) {
        setIsAnalyzingVision(false);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void askQuestion();
  }

  function handleImagePreviewError(event: SyntheticEvent<HTMLImageElement>) {
    event.currentTarget.hidden = true;
    setError("A memory image could not be displayed.");
  }

  function reportImagePreviewError() {
    setError("A memory image could not be displayed.");
  }

  function forgetCapture() {
    captureRequestRef.current += 1;
    analysisRequestRef.current += 1;
    setIsAnalyzingVision(false);
    setCaptureObservationId(null);
    setIsRecordingCapture(false);
  }

  async function recordCapture(capture: Capture) {
    const requestId = captureRequestRef.current + 1;
    captureRequestRef.current = requestId;
    setIsRecordingCapture(true);
    try {
      const response = await memoryCueFetch(`${API_URL}/api/observations`, activeUserId, {
        method: "POST",
        body: observationFormData(capture),
      });
      const payload: unknown = response.ok ? await response.json() : null;
      if (captureRequestRef.current === requestId && isRecord(payload) && typeof payload.id === "number") {
        setCaptureObservationId(payload.id);
      }
    } catch {
      // Saving falls back to uploading the image with the reviewed memory.
    } finally {
      if (captureRequestRef.current === requestId) {
        setIsRecordingCapture(false);
      }
    }
  }

  function selectUploadedImage(nextFile: File | null) {
    forgetCapture();
    setMemoryImage(nextFile);
    setMemoryImageSource(nextFile ? "upload" : null);
    setSaveMessage(null);
    setError(null);
    setVisionAnalysis(null);
    setVisionMessage(null);
    setVisionError(false);
    setCameraSaved(false);
    setPreviewUrl(nextFile ? URL.createObjectURL(nextFile) : null);
    clearHud();
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    selectUploadedImage(event.target.files?.[0] ?? null);
  }

  async function selectDemoImage(path: string, name: string) {
    const requestProfileVersion = profileVersionRef.current;
    const response = await fetch(path);
    if (profileVersionRef.current !== requestProfileVersion) {
      return;
    }
    if (!response.ok) {
      setError("The demo image could not be loaded.");
      return;
    }
    const image = await response.blob();
    if (profileVersionRef.current !== requestProfileVersion) {
      return;
    }
    selectUploadedImage(new File([image], name, { type: "image/jpeg" }));
  }

  function handleCameraCapture(capture: Capture) {
    const file = capture.image;
    analysisRequestRef.current += 1;
    setIsAnalyzingVision(false);
    setMemoryImage(file);
    setMemoryImageSource("camera");
    setMemoryTimestamp(localDateTimeValue(capture.capturedAt));
    setMemoryLocation("");
    setMemoryActivity("");
    setMemoryDescription("");
    setMemoryObjectName("");
    setVisionAnalysis(null);
    setVisionMessage(null);
    setVisionError(false);
    setCameraSaved(false);
    setSaveMessage(null);
    setError(null);
    setPreviewUrl(URL.createObjectURL(file));
    clearHud();
    void recordCapture(capture);
  }

  async function scanObjectLabel(label: string | null) {
    const requestUserId = activeUserId;
    const requestProfileVersion = profileVersionRef.current;
    setHudState("querying");
    setHudAnswer(null);
    setHudError(null);
    setHudEvidence([]);
    if (label === null) {
      setHudAnswer(
        language === "ar"
          ? "لم أجد ملصق MemoryCue في الصورة. اقترب من الملصق وحاول مرة أخرى."
          : "No MemoryCue label is in view. Move closer to the sticker and try again.",
      );
      setHudState("unknown");
      return;
    }
    try {
      const response = await memoryCueFetch(`${API_URL}/api/objects/scan`, requestUserId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, language }),
      });
      if (profileVersionRef.current !== requestProfileVersion) return;
      if (!response.ok) {
        throw new Error("The label could not be checked.");
      }
      const result = (await response.json()) as { recognized: boolean; answer: string };
      if (profileVersionRef.current !== requestProfileVersion) return;
      setHudAnswer(result.answer);
      setHudState(result.recognized ? "result" : "unknown");
    } catch (requestError) {
      if (profileVersionRef.current !== requestProfileVersion) return;
      setHudError(requestError instanceof Error ? requestError.message : "The label could not be checked.");
      setHudState("error");
    }
  }

  function handleCameraRetake() {
    forgetCapture();
    setMemoryImage(null);
    setMemoryImageSource(null);
    setMemoryLocation("");
    setMemoryActivity("");
    setMemoryDescription("");
    setMemoryObjectName("");
    setVisionAnalysis(null);
    setVisionMessage(null);
    setVisionError(false);
    setCameraSaved(false);
    setSaveMessage(null);
    setError(null);
    setPreviewUrl(null);
    clearHud();
  }

  function handleProfileChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextUserId = Number(event.target.value);
    if (!DEMO_PROFILES.some((profile) => profile.id === nextUserId)) {
      return;
    }
    profileVersionRef.current += 1;
    proactiveRequestRef.current += 1;
    dismissedCueKeysRef.current.clear();
    cancelVoice();
    setActiveUserId(nextUserId);
    setQuestion("");
    setResult(null);
    setQueryError(null);
    setIsLoading(false);
    setIsAnalyzingVision(false);
    setIsSavingMemory(false);
    setIsRecognizingFace(false);
    setProactiveCue(null);
    handleCameraRetake();
  }

  return (
    <main className="wearer-shell wearer-light page-shell">
      <SiteNav />
      <section className="app-card wearer-card" aria-labelledby="page-title">
        <header className="app-header">
          <div>
            <p className="eyebrow">Hello, {activeProfile.name}</p>
            <h1 id="page-title">MemoryCue</h1>
          </div>
          <div className="header-actions">
            <label className="profile-selector">
              <span>Profile</span>
              <select value={activeUserId} onChange={handleProfileChange}>
                {DEMO_PROFILES.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        {enabledModules.length > 0 && (
          <nav className="module-strip" aria-label="Glasses modules">
            <ul>
              {enabledModules.map((module) => (
                <li key={module.key} className={`module-chip module-chip-${module.availability}`}>
                  {module.name}
                </li>
              ))}
            </ul>
          </nav>
        )}

        {callsEnabled && contacts.length > 0 && (
          <section className="calls-panel" aria-labelledby="calls-heading">
            <h2 id="calls-heading">{language === "ar" ? "اتصل بأحبائك" : "Call a loved one"}</h2>
            <ul className="calls-list">
              {contacts.map((contact) => (
                <li key={contact.id}>
                  <a className="call-button" href={`tel:${contact.phone.replace(/[^+0-9]/g, "")}`}>
                    <span className="call-name">{contact.name}</span>
                    <span className="call-relationship">{contact.relationship}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section
          className="question-panel ask-panel"
          aria-labelledby="question-heading"
          lang={language}
          dir={askDirection}
        >
          <div className="ask-heading-row">
            <h2 id="question-heading">{askCopy.heading}</h2>
            <div className="language-toggle" role="group" aria-label="Answer language">
              <button
                className={language === "en" ? "is-selected" : ""}
                type="button"
                aria-pressed={language === "en"}
                onClick={() => changeLanguage("en")}
                lang="en"
              >
                English
              </button>
              <button
                className={language === "ar" ? "is-selected" : ""}
                type="button"
                aria-pressed={language === "ar"}
                onClick={() => changeLanguage("ar")}
                lang="ar"
              >
                العربية
              </button>
            </div>
          </div>
          <form className="question-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="question">
              {askCopy.label}
            </label>
            <input
              id="question"
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={askCopy.placeholder}
              autoComplete="off"
            />
            {voiceInputSupported && (
              <button
                className={`secondary-button voice-question-button ${questionVoiceActive ? "is-listening" : ""}`}
                type="button"
                aria-pressed={questionVoiceActive}
                onClick={() => (questionVoiceActive ? cancelVoice() : startVoice())}
                disabled={isLoading && !questionVoiceActive}
              >
                {questionVoiceActive ? askCopy.stopVoice : askCopy.voice}
              </button>
            )}
            <button className="primary-button" type="submit" disabled={isLoading || !question.trim()}>
              {isLoading ? askCopy.asking : askCopy.ask}
            </button>
          </form>
          {questionVoiceStatus && (
            <p
              className={`voice-question-status ${voicePhase === "error" ? "is-error" : ""}`}
              data-testid="voice-question-status"
              role="status"
            >
              {questionVoiceStatus}
            </p>
          )}

          <div className="suggestions" aria-label="Supported example questions">
            <p>{askCopy.examples}</p>
            <div className="suggestion-list">
              {askCopy.suggestions.map((suggestion) => (
                <button
                  className="suggestion-button"
                  key={suggestion}
                  type="button"
                  onClick={() => void askQuestion(suggestion)}
                  disabled={isLoading}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          {queryError && <p className="error-message" role="alert">{queryError}</p>}

          <div
            className={`answer-panel ${result?.intent === "unknown" ? "is-unknown" : ""}`}
            aria-live="polite"
            aria-labelledby="answer-heading"
          >
            <div className="answer-heading-row">
              <p className="section-kicker" id="answer-heading">{askCopy.answer}</p>
              {speechOutputSupported && (
                <label className="speak-toggle">
                  <input
                    type="checkbox"
                    checked={speakAnswers}
                    onChange={(event) => {
                      setSpeakAnswers(event.target.checked);
                      if (!event.target.checked) {
                        stopSpeaking();
                      }
                    }}
                  />
                  <span>{askCopy.speakAnswers}</span>
                </label>
              )}
            </div>
            {result ? (
              <>
                <p className="answer-text" lang={result.language} dir={result.language === "ar" ? "rtl" : "ltr"}>
                  {result.answer}
                </p>
                {result.intent === "unknown" ? (
                  <p className="answer-note" data-testid="answer-no-sources">{askCopy.noSources}</p>
                ) : (
                  answerSources.length > 0 && (
                    <div className="answer-sources" data-testid="answer-sources">
                      <span>{askCopy.sources}</span>
                      <ul>
                        {answerSources.map((item) => {
                          const recordedAt = formatRecordedAt(item.recorded_at, language);
                          return (
                            <li key={item.source_id}>
                              <strong>{item.detail}</strong>
                              {recordedAt && <span>{recordedAt}</span>}
                              {item.corrected_at && <span className="answer-source-corrected">{askCopy.corrected}</span>}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )
                )}
              </>
            ) : (
              <p className="empty-answer">{isLoading ? askCopy.loading : askCopy.empty}</p>
            )}
          </div>
        </section>

        <div className="wearer-capture-row">
          <GlassesSimulator
            capturedFrame={memoryImageSource === "camera" ? memoryImage : null}
            capturedPreviewUrl={memoryImageSource === "camera" ? previewUrl : null}
            isAnalyzing={isAnalyzingVision && memoryImageSource === "camera"}
            isSaving={isSavingMemory && memoryImageSource === "camera"}
            analysisComplete={Boolean(visionAnalysis && memoryImageSource === "camera")}
            saved={cameraSaved}
            onCapture={handleCameraCapture}
            onRetake={handleCameraRetake}
            onAnalyze={() => void analyzeImage()}
            onRecognize={(file) => void recognizePerson(file)}
            onScanLabel={(label) => void scanObjectLabel(label)}
            isRecognizing={isRecognizingFace}
            recognitionEnabled={moduleOn("recognition")}
            remindersEnabled={moduleOn("reminders")}
            hudState={hudState}
            hudAnswer={hudAnswer}
            hudError={hudError}
            hudEvidence={hudEvidence}
            language={language}
            proactiveCue={proactiveCue}
            proactiveCuesEnabled={proactiveCuesEnabled}
            onProactiveCueVisibilityChange={handleProactiveCueVisibilityChange}
            onProactiveCuesChange={(enabled) => {
              setProactiveCuesEnabled(enabled);
              if (!enabled) {
                proactiveRequestRef.current += 1;
                clearProactiveCue();
              }
            }}
            onDismissHud={dismissHud}
            onImagePreviewError={reportImagePreviewError}
          />

          <details
            className="memory-panel memory-review"
            open={Boolean(memoryImage || visionAnalysis || saveMessage)}
            aria-labelledby="memory-heading"
          >
            <summary className="memory-review-summary">
              <span>Add a memory</span>
              <small>Review before saving</small>
            </summary>
            <div className="memory-panel-heading">
              <div>
                <p className="section-kicker">Review memory</p>
                <h2 id="memory-heading">Review before saving</h2>
              </div>
              <p className="memory-helper">
                If an external vision provider is configured, AI can suggest details. Review or edit every field before
                saving, or complete the form manually.
              </p>
            </div>

            <div className="memory-form">
              <label className="file-picker">
                <span>Upload an image</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                />
              </label>
              <div className="demo-image-picker" aria-label="Demo images">
                <span>Or choose a demo scene</span>
                <div>
                  {DEMO_IMAGES.map((image) => (
                    <button
                      className="demo-image-button"
                      type="button"
                      key={image.path}
                      onClick={() => void selectDemoImage(image.path, image.name)}
                    >
                      <img src={image.path} alt="" />
                      <span>{image.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              {memoryImage && (
                <div className="selected-image">
                  {previewUrl && (
                    <img src={previewUrl} alt="Selected memory preview" onError={handleImagePreviewError} />
                  )}
                  <div>
                    <strong>{memoryImage.name}</strong>
                    <span>{Math.max(1, Math.round(memoryImage.size / 1024))} KB selected</span>
                  </div>
                </div>
              )}
              <div className="analysis-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => void analyzeImage()}
                  disabled={!memoryImage || isAnalyzingVision || isSavingMemory}
                >
                  {isAnalyzingVision ? "Analyzing..." : "Analyze with AI"}
                </button>
                {visionMessage && (
                  <p className={`vision-status ${visionError ? "is-error" : ""}`} role="status">
                    {visionMessage}
                  </p>
                )}
              </div>
              {visionAnalysis && (
                <div className="ai-suggestions" role="status">
                  <strong>AI suggestions — review before saving</strong>
                  <span>
                    Visible objects: {visionAnalysis.objects.length
                      ? visionAnalysis.objects.map((object) => object.name).join(", ")
                      : "none identified"}
                  </span>
                </div>
              )}

              <div className="memory-form-grid">
                <label>
                  <span>Time</span>
                  <input
                    type="datetime-local"
                    value={memoryTimestamp}
                    onChange={(event) => setMemoryTimestamp(event.target.value)}
                  />
                </label>
                <label>
                  <span>Location</span>
                  <input
                    type="text"
                    value={memoryLocation}
                    onChange={(event) => setMemoryLocation(event.target.value)}
                    placeholder="e.g. Kitchen counter"
                  />
                </label>
              </div>
              <label>
                <span>Description</span>
                <textarea
                  value={memoryDescription}
                  onChange={(event) => setMemoryDescription(event.target.value)}
                  placeholder="e.g. I left my keys on the kitchen counter."
                  rows={3}
                />
              </label>
              <label>
                <span>Activity <em>(optional)</em></span>
                <input
                  type="text"
                  value={memoryActivity}
                  onChange={(event) => setMemoryActivity(event.target.value)}
                  placeholder="e.g. preparing to leave"
                />
              </label>
              <label>
                <span>Object <em>(optional)</em></span>
                <input
                  type="text"
                  value={memoryObjectName}
                  onChange={(event) => setMemoryObjectName(event.target.value)}
                  placeholder="e.g. keys"
                />
              </label>
              <div className="save-row">
                <button className="primary-button" type="button" onClick={saveMemory} disabled={isSavingMemory || isRecordingCapture}>
                  {isSavingMemory ? "Saving..." : "Save memory"}
                </button>
                {saveMessage && <p className="success-message" role="status">{saveMessage}</p>}
              </div>
            </div>
          </details>
          {error && <p className="error-message" role="alert">{error}</p>}
        </div>

        <RewindPanel
          key={activeUserId}
          apiUrl={API_URL}
          userId={activeUserId}
          language={language}
          refreshToken={rewindRefreshToken}
        />
      </section>
    </main>
  );
}
