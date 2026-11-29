import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import * as Speech from "expo-speech";
import { HintRow } from "../../components/HintRow";
import { Screen } from "../../components/Screen";
import { Sheet } from "../../components/Sheet";
import { getJson, memoryCueFetch, type MemoryListItem, type ProactiveCue, type ScheduleItem } from "../../lib/api";
import { useSession } from "../../lib/session";
import { colors, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";
import { dateLabel, dayKey, timeLabel } from "../../lib/format";

const POLL_MS = 30_000;
const FILTERS = ["All", "Coming up", "Done"] as const;

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** The rooms of the home, drawn as a simple plan; each pin is the latest saved moment in that room. */
const ROOMS: { name: string; match: RegExp; x: number; y: number; w: number; h: number }[] = [
  { name: "Kitchen", match: /kitchen/i, x: 0, y: 0, w: 0.5, h: 0.5 },
  { name: "Living room", match: /living|lounge|sofa/i, x: 0.5, y: 0, w: 0.5, h: 0.5 },
  { name: "Hallway", match: /hall|door|entrance/i, x: 0, y: 0.5, w: 0.5, h: 0.5 },
  { name: "Bedroom", match: /bed|bath/i, x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
];

function HomeMap({ memories, onPick }: { memories: MemoryListItem[]; onPick: (room: string, memory: MemoryListItem | null) => void }) {
  return (
    <View style={{ aspectRatio: 1.45, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.45)", borderWidth: 1, borderColor: colors.border, padding: 8, flexDirection: "row", flexWrap: "wrap" }}>
      {ROOMS.map((room) => {
        const latest = memories.find((memory) => room.match.test(memory.location)) ?? null;
        return (
          <Pressable key={room.name} accessibilityRole="button" accessibilityLabel={`${room.name}${latest ? `: ${latest.description}` : ""}`} onPress={() => onPick(room.name, latest)} style={{ width: `${room.w * 100}%`, height: `${room.h * 100}%`, padding: 4 }}>
            <View style={{ flex: 1, borderRadius: 10, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, padding: 8, justifyContent: "space-between" }}>
              <Text style={{ fontSize: 10, fontFamily: fonts.semibold, color: colors.muted }}>{room.name}</Text>
              {latest ? (
                <View style={{ gap: 2 }}>
                  <View style={[ui.row, { gap: 4 }]}>
                    <Ionicons name="location" size={12} color={colors.accent} />
                    <Text style={{ fontSize: 9, fontFamily: fonts.semibold, color: colors.accentDeep }}>{timeLabel(latest.timestamp)}</Text>
                  </View>
                  <Text numberOfLines={2} style={{ fontSize: 9, lineHeight: 12, fontFamily: fonts.regular, color: colors.text }}>{latest.title ? latest.title[0].toUpperCase() + latest.title.slice(1) : latest.description}</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 9, fontFamily: fonts.regular, color: colors.faint }}>Nothing saved here</Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function RemindersScreen() {
  const { userId, language, moduleOn } = useSession();
  const [cue, setCue] = useState<ProactiveCue | null>(null);
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [memories, setMemories] = useState<MemoryListItem[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [picked, setPicked] = useState<{ room: string; memory: MemoryListItem | null } | null>(null);
  const [now, setNow] = useState(() => new Date());
  const alerted = useRef<Set<string>>(new Set());

  const poll = useCallback(async () => {
    setNow(new Date());
    try {
      const [payload, schedule, moments] = await Promise.all([
        getJson<{ cues: ProactiveCue[] }>("/api/cues", userId),
        getJson<ScheduleItem[]>("/api/schedule", userId),
        getJson<MemoryListItem[]>("/api/memories", userId),
      ]);
      const next = payload.cues[0] ?? null;
      setCue(next);
      setItems(schedule);
      setMemories(moments);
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

  const ar = language === "ar";
  const todayKey = dayKey(now.toISOString());
  const visible = items.filter((item) => {
    const done = new Date(item.scheduled_at) <= now;
    return filter === "All" || (filter === "Done" ? done : !done);
  });
  const todays = visible.filter((item) => dayKey(item.scheduled_at) === todayKey);
  const later = visible.filter((item) => dayKey(item.scheduled_at) !== todayKey);

  return (
    <Screen title={ar ? "التذكيرات" : "Reminders"}>
      {!moduleOn("reminders") && <Text style={ui.muted}>Reminders are switched off by your caregiver.</Text>}
      {status && <Text style={[ui.body, { color: colors.danger }]}>{status}</Text>}

      {cue && (
        <View style={[ui.card, { borderColor: colors.accent, backgroundColor: colors.accentSoft }]} accessibilityRole={cue.type === "schedule_due" ? "alert" : undefined}>
          <View style={ui.row}>
            <Ionicons name={cue.type === "schedule_due" ? "alarm" : "time"} size={18} color={colors.accentDeep} />
            <Text style={[ui.section, { color: colors.accentDeep }]}>{cue.title}</Text>
          </View>
          <Text style={ui.body}>{cue.message}</Text>
          <Pressable accessibilityRole="button" onPress={() => void dismiss()} style={[ui.buttonSecondary, { alignSelf: "flex-start", minHeight: 36 }]}>
            <Text style={ui.buttonSecondaryText}>{ar ? "حسنًا" : "OK, got it"}</Text>
          </Pressable>
        </View>
      )}

      <View style={{ gap: 8 }}>
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={ui.section}>{ar ? "في البيت" : "Around the home"}</Text>
          <Text style={ui.muted}>{ar ? "آخر لحظة محفوظة في كل غرفة" : "Latest saved moment in each room"}</Text>
        </View>
        <HomeMap memories={memories} onPick={(room, memory) => setPicked({ room, memory })} />
      </View>

      <View style={{ gap: 8 }}>
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={ui.section}>{ar ? "تلميحات في وقتها" : "Timely Hints"}</Text>
          <View style={[ui.row, { gap: 4 }]}>
            {FILTERS.map((option) => (
              <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: filter === option }} onPress={() => setFilter(option)} style={[ui.pill, { paddingVertical: 5, paddingHorizontal: 9 }, filter === option && { backgroundColor: colors.dark, borderColor: colors.dark }]}>
                <Text style={[ui.pillText, { fontSize: 11 }, filter === option && { color: "#fff" }]}>{option}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text style={ui.label}>{ar ? "اليوم" : "Today"}</Text>
        {todays.length === 0 && <Text style={ui.muted}>{ar ? "لا شيء هنا." : "Nothing here."}</Text>}
        {todays.map((item) => {
          const done = new Date(item.scheduled_at) <= now;
          return <HintRow key={item.id} time={timeLabel(item.scheduled_at)} title={item.title} done={done} tag={done ? "Done" : "Coming up"} onPress={() => Speech.speak(`${item.title} at ${timeLabel(item.scheduled_at)}`, { language: ar ? "ar" : "en" })} />;
        })}
        {later.length > 0 && (
          <>
            <Text style={ui.label}>{ar ? "لاحقًا" : "Later"}</Text>
            {later.map((item) => <HintRow key={item.id} time={dateLabel(item.scheduled_at)} title={item.title} detail={timeLabel(item.scheduled_at)} done={new Date(item.scheduled_at) <= now} />)}
          </>
        )}
        <Text style={ui.muted}>{ar ? "يضيف مقدم الرعاية التذكيرات من بوابته." : "Your caregiver adds and changes hints from their portal; passed ones are ticked here."}</Text>
      </View>

      <Sheet open={picked !== null} onClose={() => setPicked(null)} title={picked?.room ?? ""}>
        {picked?.memory ? (
          <View style={{ gap: 6 }}>
            <Text style={ui.badge}>{timeLabel(picked.memory.timestamp)} · {picked.memory.location}</Text>
            <Text style={ui.answer}>{picked.memory.description}</Text>
            {picked.memory.episode_title && <Text style={ui.muted}>{picked.memory.episode_title}</Text>}
            <Pressable accessibilityRole="button" onPress={() => Speech.speak(picked.memory!.description, { language: ar ? "ar" : "en" })} style={[ui.row, { alignSelf: "flex-start", gap: 6 }]}>
              <Ionicons name="volume-high-outline" size={16} color={colors.accent} />
              <Text style={{ color: colors.accent, fontFamily: fonts.semibold, fontSize: 13 }}>{ar ? "اسمع" : "Hear it"}</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={ui.body}>{ar ? "لا توجد لحظة محفوظة في هذه الغرفة." : "No saved moment in this room yet."}</Text>
        )}
      </Sheet>
    </Screen>
  );
}
