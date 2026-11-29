import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import * as Speech from "expo-speech";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { getJson, memoryCueFetch, type ProactiveCue, type ScheduleItem } from "../../lib/api";
import { useSession } from "../../lib/session";
import { colors, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";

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

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function partOfDay(iso: string): "Morning" | "Afternoon" | "Evening" {
  const hour = new Date(iso).getHours();
  return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
}

export default function TodayScreen() {
  const { userId, language, moduleOn } = useSession();
  const [cue, setCue] = useState<ProactiveCue | null>(null);
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const alerted = useRef<Set<string>>(new Set());

  const poll = useCallback(async () => {
    setNow(new Date());
    try {
      const [payload, schedule] = await Promise.all([
        getJson<{ cues: ProactiveCue[] }>("/api/cues", userId),
        getJson<ScheduleItem[]>("/api/schedule", userId),
      ]);
      const next = payload.cues[0] ?? null;
      setCue(next);
      setItems(schedule);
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
      setStatus("Today's plan could not be loaded.");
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

  const ar = language === "ar";
  const done = items.filter((item) => new Date(item.scheduled_at) <= now).length;
  const progress = items.length ? done / items.length : 0;
  const groups = (["Morning", "Afternoon", "Evening"] as const)
    .map((part) => ({ part, items: items.filter((item) => partOfDay(item.scheduled_at) === part) }))
    .filter((group) => group.items.length > 0);
  const dateLabel = now.toLocaleDateString(ar ? "ar" : undefined, { weekday: "long", day: "numeric", month: "long" });

  return (
    <Screen title={ar ? "اليوم" : "Today"} subtitle={dateLabel}>
      {!moduleOn("reminders") && <Text style={ui.muted}>Reminders are switched off by your caregiver.</Text>}
      {status && <Text style={[ui.body, { color: colors.danger }]}>{status}</Text>}

      {cue && (
        <View style={[ui.card, cue.type === "schedule_due" && { borderColor: colors.accent, borderWidth: 2 }]} accessibilityRole={cue.type === "schedule_due" ? "alert" : undefined}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={cue.type === "schedule_due" ? "alarm" : "time"} size={24} color={colors.accentDeep} />
            </View>
            <Text style={ui.badge}>{cue.title}</Text>
          </View>
          <Text style={ui.answer}>{cue.message}</Text>
          <BigButton label={ar ? "حسنًا" : "OK, got it"} onPress={() => void dismiss()} secondary />
        </View>
      )}

      <View style={ui.card}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={ui.section}>{ar ? "خطة اليوم" : "Today's plan"}</Text>
          <Text style={ui.badge}>{items.length ? `${done} of ${items.length} passed` : ar ? "لا شيء" : "Nothing planned"}</Text>
        </View>
        <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.accentSoft, overflow: "hidden" }}>
          <View style={{ width: `${Math.round(progress * 100)}%`, height: "100%", backgroundColor: colors.accent, borderRadius: 6 }} />
        </View>
        <Text style={ui.muted}>{ar ? "الجدول من مقدم الرعاية." : "Set by your caregiver. Times that have passed are ticked."}</Text>
      </View>

      {groups.map((group) => (
        <View key={group.part} style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name={group.part === "Morning" ? "sunny" : group.part === "Afternoon" ? "partly-sunny" : "moon"} size={20} color={colors.amber} />
            <Text style={ui.section}>{group.part}</Text>
          </View>
          {group.items.map((item) => {
            const passed = new Date(item.scheduled_at) <= now;
            return (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => Speech.speak(`${item.title} at ${timeLabel(item.scheduled_at)}`, { language: ar ? "ar" : "en" })} style={[ui.card, { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16 }]}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: passed ? colors.accent : colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={passed ? "checkmark" : "time-outline"} size={22} color={passed ? "#fff" : colors.accentDeep} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontFamily: fonts.bold, color: colors.text }}>{item.title}</Text>
                  <Text style={ui.muted}>{timeLabel(item.scheduled_at)}</Text>
                </View>
                <Text style={passed ? ui.badge : [ui.badge, { backgroundColor: colors.amberSoft, color: "#92400e" }]}>{passed ? "Done" : "Coming up"}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
