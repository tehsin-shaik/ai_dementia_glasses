import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Text, Vibration, View } from "react-native";
import * as Notifications from "expo-notifications";
import * as Speech from "expo-speech";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { getJson, memoryCueFetch, type ProactiveCue } from "../../lib/api";
import { useSession } from "../../lib/session";
import { ui } from "../../lib/theme";

const POLL_MS = 30_000;

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export default function TodayScreen() {
  const { userId, language, moduleOn } = useSession();
  const [cue, setCue] = useState<ProactiveCue | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const alerted = useRef<Set<string>>(new Set());

  const poll = useCallback(async () => {
    try {
      const payload = await getJson<{ cues: ProactiveCue[] }>("/api/cues", userId);
      const next = payload.cues[0] ?? null;
      setCue(next);
      setStatus(null);
      if (next && next.type === "schedule_due" && !alerted.current.has(next.id)) {
        alerted.current.add(next.id);
        Vibration.vibrate([0, 200, 100, 200]);
        Speech.speak(next.message, { language: language === "ar" ? "ar" : "en" });
        if (Platform.OS !== "web") {
          const permission = await Notifications.requestPermissionsAsync();
          if (permission.granted) {
            await Notifications.scheduleNotificationAsync({ content: { title: next.title, body: next.message }, trigger: null });
          }
        }
      }
    } catch {
      setStatus("Reminders could not be loaded.");
    }
  }, [userId, language]);

  useEffect(() => {
    alerted.current.clear();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void poll();
    const id = setInterval(() => void poll(), POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  async function dismiss() {
    if (!cue) return;
    await memoryCueFetch(`/api/cues/${encodeURIComponent(cue.id)}/dismiss`, userId, { method: "POST" });
    setCue(null);
    void poll();
  }

  return (
    <Screen title={language === "ar" ? "اليوم" : "Today"}>
      {!moduleOn("reminders") && <Text style={ui.muted}>Reminders are switched off by your caregiver.</Text>}
      {cue ? (
        <View style={[ui.card, cue.type === "schedule_due" && { borderColor: "#0f766e", borderWidth: 2 }]} accessibilityRole={cue.type === "schedule_due" ? "alert" : undefined}>
          <Text style={ui.badge}>{cue.title}</Text>
          <Text style={ui.answer}>{cue.message}</Text>
          <BigButton label={language === "ar" ? "حسنًا" : "OK, got it"} onPress={() => void dismiss()} secondary />
        </View>
      ) : (
        <Text style={ui.body}>{status ?? (language === "ar" ? "لا شيء الآن." : "Nothing right now.")}</Text>
      )}
      <Text style={ui.muted}>
        Reminders come from the schedule your caregiver set. When one is due you get a sound, a vibration and a notification.
      </Text>
    </Screen>
  );
}
