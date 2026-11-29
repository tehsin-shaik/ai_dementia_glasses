import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import { Calendar } from "../../components/Calendar";
import { HintRow } from "../../components/HintRow";
import { MemoryTile } from "../../components/MemoryTile";
import { Screen } from "../../components/Screen";
import { getJson, postJson, type MemoryListItem, type QueryResponse, type ScheduleItem } from "../../lib/api";
import { useSession } from "../../lib/session";
import { colors, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";
import { dayKey, timeLabel } from "../../lib/format";

const SUGGESTIONS = {
  en: ["Where are my keys?", "What was I doing?", "Who is Sarah?", "What am I doing today?"],
  ar: ["أين مفاتيحي؟", "ماذا كنت أفعل؟", "من هي سارة؟", "ماذا سأفعل اليوم؟"],
} as const;

export default function HomeScreen() {
  const { userId, language, moduleOn } = useSession();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [memories, setMemories] = useState<MemoryListItem[]>([]);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    setNow(new Date());
    const [items, moments] = await Promise.allSettled([getJson<ScheduleItem[]>("/api/schedule", userId), getJson<MemoryListItem[]>("/api/memories", userId)]);
    setSchedule(items.status === "fulfilled" ? items.value : []);
    setMemories(moments.status === "fulfilled" ? moments.value : []);
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const id = setInterval(() => void load(), 60_000);
    return () => clearInterval(id);
  }, [load]);

  async function ask(text = question) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await postJson<QueryResponse>("/api/query", userId, { question: trimmed, language });
      setResult(response);
      Speech.stop();
      Speech.speak(response.answer, { language: language === "ar" ? "ar" : "en" });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The question could not be answered.");
    } finally {
      setBusy(false);
    }
  }

  const ar = language === "ar";
  const today = schedule.filter((item) => dayKey(item.scheduled_at) === dayKey(now.toISOString()));
  const actions = [
    moduleOn("recognition") && { icon: "person-outline" as const, label: ar ? "من هذا؟" : "Who is this?", to: "/(tabs)/see" as const },
    moduleOn("recognition") && { icon: "qr-code-outline" as const, label: ar ? "ما هذا؟" : "What is this?", to: "/(tabs)/see" as const },
    moduleOn("calls") && { icon: "call-outline" as const, label: ar ? "اتصل" : "Call", to: "/(tabs)/call" as const },
    { icon: "shield-checkmark-outline" as const, label: ar ? "آمن" : "Safe", to: "/(tabs)/safe" as const },
  ].filter((action): action is Exclude<typeof action, false> => Boolean(action));

  return (
    <Screen title={ar ? "الرئيسية" : "Home"}>
      <View style={{ gap: 8 }}>
        <View style={[ui.row, { gap: 8 }]}>
          <View style={[ui.row, ui.input, { flex: 1, paddingHorizontal: 12 }]}>
            <Ionicons name="search" size={16} color={colors.muted} />
            <TextInput
              style={{ flex: 1, fontSize: 14, color: colors.text, fontFamily: fonts.regular, paddingVertical: 10 }}
              value={question}
              onChangeText={setQuestion}
              placeholder={ar ? "اسألني عن أشيائك ويومك" : "Ask about your things, your day, your people…"}
              placeholderTextColor={colors.faint}
              returnKeyType="send"
              onSubmitEditing={() => void ask()}
              accessibilityLabel="Question"
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Ask" disabled={busy || !question.trim()} onPress={() => void ask()} style={[ui.button, { width: 44, paddingHorizontal: 0, opacity: busy || !question.trim() ? 0.4 : 1 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-up" size={18} color="#fff" />}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {SUGGESTIONS[language].map((text) => (
            <Pressable key={text} accessibilityRole="button" onPress={() => { setQuestion(text); void ask(text); }} style={ui.pill}>
              <Text style={ui.pillText}>{text}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {error && <Text style={[ui.body, { color: colors.danger }]} accessibilityRole="alert">{error}</Text>}
        {result && (
          <View style={ui.card} accessibilityLiveRegion="polite">
            <Text style={ui.badge}>{result.evidence.length > 0 ? (ar ? "من لحظاتك المحفوظة" : "From your saved moments") : ar ? "إجابة" : "Answer"}</Text>
            <Text style={ui.answer}>{result.answer}</Text>
            {result.evidence.length > 0 ? (
              <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
                {result.evidence.map((item) => (
                  <View key={item.source_id} style={[ui.row, { alignItems: "flex-start", gap: 6 }]}>
                    <Ionicons name="checkmark-circle" size={14} color={colors.green} style={{ marginTop: 2 }} />
                    <Text style={[ui.muted, { flex: 1 }]}>{item.label}: {item.detail}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={ui.muted}>{ar ? "لا يوجد سجل محفوظ لهذا." : "Nothing saved supports more than this."}</Text>
            )}
            <Pressable accessibilityRole="button" onPress={() => Speech.speak(result.answer, { language: ar ? "ar" : "en" })} style={[ui.row, { alignSelf: "flex-start", gap: 6 }]}>
              <Ionicons name="volume-high-outline" size={16} color={colors.accent} />
              <Text style={{ color: colors.accent, fontFamily: fonts.semibold, fontSize: 13 }}>{ar ? "اسمع مرة أخرى" : "Hear it again"}</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={ui.section}>{ar ? "اليوم" : "Today"}</Text>
          {moduleOn("reminders") && (
            <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/reminders")}><Text style={{ fontSize: 12, fontFamily: fonts.medium, color: colors.accent }}>{ar ? "الكل" : "See all"}</Text></Pressable>
          )}
        </View>
        {today.length === 0 && <Text style={ui.muted}>{ar ? "لا شيء مخطط لليوم." : "Nothing planned for today."}</Text>}
        {today.map((item) => (
          <HintRow key={item.id} time={timeLabel(item.scheduled_at)} title={item.title} done={new Date(item.scheduled_at) <= now} tag={new Date(item.scheduled_at) <= now ? "Done" : "Coming up"} onPress={() => Speech.speak(`${item.title} at ${timeLabel(item.scheduled_at)}`, { language: ar ? "ar" : "en" })} />
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={ui.section}>{ar ? "أبرز لحظات الأسبوع" : "Weekly Highlights"}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/memories")}><Text style={{ fontSize: 12, fontFamily: fonts.medium, color: colors.accent }}>{ar ? "الكل" : "See all"}</Text></Pressable>
        </View>
        {memories.length === 0 && <Text style={ui.muted}>{ar ? "لا توجد لحظات محفوظة بعد." : "No saved moments yet."}</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {memories.slice(0, 8).map((item) => <MemoryTile key={item.id} item={item} onPress={() => router.push("/(tabs)/memories")} />)}
        </ScrollView>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={ui.section}>{ar ? "القادم" : "Coming Up"}</Text>
        <Calendar marked={schedule.map((item) => dayKey(item.scheduled_at))} today={now} />
      </View>

      {actions.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={ui.section}>{ar ? "إجراءات سريعة" : "Quick actions"}</Text>
          <View style={[ui.row, { gap: 8 }]}>
            {actions.map((action) => (
              <Pressable key={action.label} accessibilityRole="button" onPress={() => router.push(action.to)} style={[ui.card, { flex: 1, alignItems: "center", padding: 10, gap: 6 }]}>
                <Ionicons name={action.icon} size={20} color={colors.text} />
                <Text numberOfLines={1} style={{ fontSize: 10, fontFamily: fonts.medium, color: colors.text }}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}
