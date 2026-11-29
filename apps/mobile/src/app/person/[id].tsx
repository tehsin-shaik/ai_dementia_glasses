import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { Avatar } from "../../components/Avatar";
import { MemoryTile } from "../../components/MemoryTile";
import { Screen } from "../../components/Screen";
import { getJson, type MemoryListItem, type Person } from "../../lib/api";
import { useSession } from "../../lib/session";
import { colors, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";

/** One person the caregiver listed: who they are, how to call them, and saved moments that mention them. */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId, language } = useSession();
  const [person, setPerson] = useState<Person | null>(null);
  const [together, setTogether] = useState<MemoryListItem[]>([]);

  const load = useCallback(async () => {
    const [people, memories] = await Promise.allSettled([getJson<Person[]>("/api/people", userId), getJson<MemoryListItem[]>("/api/memories", userId)]);
    const found = people.status === "fulfilled" ? people.value.find((item) => String(item.id) === id) ?? null : null;
    setPerson(found);
    if (found && memories.status === "fulfilled") {
      const name = new RegExp(`\\b${found.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      setTogether(memories.value.filter((memory) => name.test(memory.description)));
    }
  }, [userId, id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const ar = language === "ar";
  const facts = person
    ? [`${person.name} is your ${person.relationship.toLowerCase()}.`, person.phone ? `You can call ${person.name} at ${person.phone}.` : null, ...together.slice(0, 4).map((memory) => memory.description)].filter((fact): fact is string => Boolean(fact))
    : [];

  return (
    <Screen title={person?.name ?? ""} back={() => router.back()}>
      {!person && <Text style={ui.muted}>This person is not in your list.</Text>}
      {person && (
        <>
          <View style={{ alignItems: "center", gap: 8 }}>
            <Avatar name={person.name} size={88} />
            <Text style={[ui.title, { fontSize: 22 }]}>{person.name} <Text style={{ fontFamily: fonts.regular, color: colors.muted, fontSize: 16 }}>({person.relationship})</Text></Text>
          </View>
          <View style={[ui.row, { gap: 8 }]}>
            <View style={[ui.card, { flex: 1, padding: 12, gap: 2 }]}>
              <Text style={ui.label}>{ar ? "الصلة" : "Relationship"}</Text>
              <Text style={ui.body}>{person.relationship}</Text>
            </View>
            {person.phone && (
              <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(`tel:${person.phone!.replace(/[^+0-9]/g, "")}`)} style={[ui.card, { flex: 1, padding: 12, gap: 2, backgroundColor: colors.dark, borderColor: colors.dark }]}>
                <Text style={[ui.label, { color: "#b9d5bf" }]}>{ar ? "اتصل" : "Call"}</Text>
                <View style={ui.row}><Ionicons name="call" size={14} color="#fff" /><Text style={[ui.body, { color: "#fff", fontFamily: fonts.semibold }]}>{person.phone}</Text></View>
              </Pressable>
            )}
          </View>
          <View style={ui.card}>
            <Text style={ui.label}>{ar ? "أشياء تتذكرها" : "Things to Remember"}</Text>
            {facts.map((fact) => (
              <View key={fact} style={[ui.row, { alignItems: "flex-start", gap: 8 }]}>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent, marginTop: 8 }} />
                <Text style={[ui.body, { flex: 1 }]}>{fact}</Text>
              </View>
            ))}
            <Pressable accessibilityRole="button" onPress={() => Speech.speak(facts.join(" "), { language: ar ? "ar" : "en" })} style={[ui.row, { alignSelf: "flex-start", gap: 6 }]}>
              <Ionicons name="volume-high-outline" size={16} color={colors.accent} />
              <Text style={{ color: colors.accent, fontFamily: fonts.semibold, fontSize: 13 }}>{ar ? "اسمع" : "Hear it"}</Text>
            </Pressable>
          </View>
          <View style={{ gap: 8 }}>
            <Text style={ui.section}>{ar ? "لحظات معًا" : "Recent Memories Together"}</Text>
            {together.length === 0 ? (
              <Text style={ui.muted}>{ar ? `لا توجد لحظات محفوظة مع ${person.name} بعد.` : `No saved moment mentions ${person.name} yet. Only what has actually been saved is shown here.`}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {together.map((memory) => <MemoryTile key={memory.id} item={memory} />)}
              </ScrollView>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
