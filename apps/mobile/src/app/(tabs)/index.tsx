import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { Header } from "../../components/Header";
import { IconTile } from "../../components/IconTile";
import { getJson, postJson, type ProactiveCue, type QueryResponse } from "../../lib/api";
import { useSession } from "../../lib/session";
import { colors, shadow, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";

const SUGGESTIONS = {
  en: ["Where are my keys?", "What was I just doing?", "What am I doing today?", "Who is Sarah?"],
  ar: ["أين مفاتيحي؟", "ماذا كنت أفعل؟", "ماذا سأفعل اليوم؟"],
};

export default function HomeScreen() {
  const { userId, language, moduleOn } = useSession();
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nextCue, setNextCue] = useState<ProactiveCue | null>(null);

  const loadCue = useCallback(async () => {
    try {
      const payload = await getJson<{ cues: ProactiveCue[] }>("/api/cues", userId);
      setNextCue(payload.cues[0] ?? null);
    } catch {
      setNextCue(null);
    }
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCue();
  }, [loadCue]);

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
  return (
    <SafeAreaView style={ui.screen} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <Header subtitle={ar ? "اسألني عن أشيائك ويومك والأشخاص الذين تعرفهم." : "Ask me about your things, your day, and the people you know."} />

        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 18, backgroundColor: colors.card, borderRadius: 999, ...shadow }}>
            <Ionicons name="search" size={20} color={colors.muted} />
            <TextInput
              style={{ flex: 1, minHeight: 58, fontSize: 18, color: colors.text, paddingRight: 12, fontFamily: fonts.regular }}
              value={question}
              onChangeText={setQuestion}
              placeholder={ar ? "اكتب سؤالك" : "Ask a question…"}
              placeholderTextColor={colors.muted}
              returnKeyType="send"
              onSubmitEditing={() => void ask()}
              accessibilityLabel="Question"
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Ask" disabled={busy || !question.trim()} onPress={() => void ask()} style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: colors.text, alignItems: "center", justifyContent: "center", opacity: busy || !question.trim() ? 0.4 : 1 }}>
            {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-up" size={24} color="#fff" />}
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {SUGGESTIONS[language].map((text) => (
            <Pressable key={text} accessibilityRole="button" onPress={() => { setQuestion(text); void ask(text); }} style={ui.pill}>
              <Text style={ui.pillText}>{text}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {error && <Text style={[ui.body, { color: colors.danger }]} accessibilityRole="alert">{error}</Text>}
        {result && (
          <View style={ui.card} accessibilityLiveRegion="polite">
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="sparkles" size={18} color={colors.accentDeep} />
              <Text style={ui.badge}>{ar ? "آخر تسجيل" : result.evidence.length > 0 ? "From your saved moments" : "Answer"}</Text>
            </View>
            <Text style={ui.answer}>{result.answer}</Text>
            {result.evidence.length > 0 ? (
              <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
                {result.evidence.map((item) => (
                  <View key={item.source_id} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
                    <Text style={[ui.muted, { flex: 1 }]}>{item.label}: {item.detail}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={ui.muted}>{ar ? "لا يوجد سجل محفوظ لهذا." : "Nothing saved supports more than this."}</Text>
            )}
            <Pressable accessibilityRole="button" onPress={() => Speech.speak(result.answer, { language: ar ? "ar" : "en" })} style={{ flexDirection: "row", gap: 8, alignItems: "center", alignSelf: "flex-start" }}>
              <Ionicons name="volume-high" size={20} color={colors.accentDeep} />
              <Text style={{ color: colors.accentDeep, fontFamily: fonts.bold, fontSize: 16 }}>{ar ? "اسمع مرة أخرى" : "Hear it again"}</Text>
            </Pressable>
          </View>
        )}

        <Text style={ui.section}>{ar ? "إجراءات سريعة" : "Quick actions"}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {moduleOn("recognition") && <IconTile icon="person" label={ar ? "من هذا؟" : "Who is this?"} tint="#2563eb" onPress={() => router.push("/(tabs)/see")} />}
          {moduleOn("recognition") && <IconTile icon="qr-code" label={ar ? "ما هذا؟" : "What is this?"} tint="#7c3aed" onPress={() => router.push("/(tabs)/see")} />}
          {moduleOn("reminders") && <IconTile icon="calendar" label={ar ? "اليوم" : "Today"} tint="#ea580c" onPress={() => router.push("/(tabs)/today")} />}
          {moduleOn("calls") && <IconTile icon="call" label={ar ? "اتصل" : "Call"} tint="#16a34a" onPress={() => router.push("/(tabs)/call")} />}
        </View>

        {nextCue && (
          <>
            <Text style={ui.section}>{ar ? "التالي" : "Coming up"}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/today")} style={[ui.card, { flexDirection: "row", alignItems: "center", gap: 14 }]}>
              <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={nextCue.type === "schedule_due" ? "alarm" : "time"} size={24} color={colors.accentDeep} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontFamily: fonts.bold, color: colors.text }}>{nextCue.title}</Text>
                <Text style={ui.muted}>{nextCue.message}</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.muted} />
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
