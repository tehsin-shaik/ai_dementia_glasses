import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Avatar } from "../components/Avatar";
import { Screen } from "../components/Screen";
import { apiUrl, DEMO_PROFILES, getJson, type Contact } from "../lib/api";
import { useSession } from "../lib/session";
import { colors, ui } from "../lib/theme";
import { fonts } from "../lib/fonts";

const AVAILABILITY = { browser: "Works on this phone and in the browser", phone: "Uses this phone's sensors", simulated: "Simulated companion device" } as const;

function Choice<T extends string | number>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={[ui.row, { gap: 10 }]}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable key={String(option.value)} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(option.value)} style={[ui.buttonSecondary, { flex: 1 }, on && { backgroundColor: colors.dark, borderColor: colors.dark }]}>
            <Text style={[ui.buttonSecondaryText, on && { color: "#fff" }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Profile, language, the emergency contact and the caregiver's module switches, each with room to breathe. */
export default function SettingsScreen() {
  const { userId, setUserId, language, setLanguage, modules } = useSession();
  const [contact, setContact] = useState<Contact | null>(null);
  const name = DEMO_PROFILES.find((profile) => profile.id === userId)?.name ?? "You";

  useEffect(() => {
    getJson<Contact[]>("/api/contacts", userId).then((list) => setContact(list[0] ?? null)).catch(() => setContact(null));
  }, [userId]);

  return (
    <Screen title="Settings" back={() => router.back()} hideSettings>
      <View style={{ alignItems: "center", gap: 10, paddingVertical: 8 }}>
        <Avatar name={name} size={84} />
        <Text style={ui.title}>{name}</Text>
      </View>

      <View style={[ui.card, { gap: 14, padding: 18 }]}>
        <Text style={ui.label}>Profile</Text>
        <Choice options={DEMO_PROFILES.map((profile) => ({ value: profile.id, label: profile.name }))} value={userId} onChange={setUserId} />
      </View>

      <View style={[ui.card, { gap: 14, padding: 18 }]}>
        <Text style={ui.label}>Language</Text>
        <Choice options={[{ value: "en" as const, label: "English" }, { value: "ar" as const, label: "العربية" }]} value={language} onChange={setLanguage} />
      </View>

      <View style={[ui.card, { gap: 12, padding: 18 }]}>
        <Text style={ui.label}>Emergency contact</Text>
        {contact ? (
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            <View style={{ gap: 2 }}>
              <Text style={[ui.body, { fontFamily: fonts.semibold }]}>{contact.name} <Text style={{ fontFamily: fonts.regular, color: colors.muted }}>({contact.relationship})</Text></Text>
              <Text style={ui.muted}>{contact.phone}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Call ${contact.name}`} onPress={() => void Linking.openURL(`tel:${contact.phone.replace(/[^+0-9]/g, "")}`)} style={[ui.button, { minHeight: 42, paddingHorizontal: 14, flexDirection: "row", gap: 8 }]}>
              <Ionicons name="call" size={16} color="#fff" />
              <Text style={ui.buttonText}>Call</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={ui.muted}>No phone number saved by your caregiver.</Text>
        )}
      </View>

      <View style={[ui.card, { gap: 0, padding: 18 }]}>
        <Text style={[ui.label, { marginBottom: 6 }]}>Glasses modules</Text>
        <Text style={[ui.muted, { marginBottom: 10 }]}>Switched on and off by your caregiver.</Text>
        {modules.length === 0 && <Text style={ui.muted}>Not loaded. Is the API reachable at {apiUrl()}?</Text>}
        {modules.map((module, index) => (
          <View key={module.key} style={[ui.row, { justifyContent: "space-between", paddingVertical: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border, opacity: module.enabled ? 1 : 0.5 }]}>
            <View style={{ flex: 1, gap: 2, paddingRight: 12 }}>
              <Text style={[ui.body, { fontFamily: fonts.semibold }]}>{module.name}</Text>
              <Text style={ui.muted}>{module.enabled ? AVAILABILITY[module.availability] : "Off"}</Text>
            </View>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: !module.enabled ? colors.faint : module.availability === "simulated" ? "#d9a84e" : colors.accent }} />
          </View>
        ))}
      </View>

      <Text style={[ui.muted, { textAlign: "center" }]}>API: {apiUrl()}{"\n"}Research prototype, not a medical device.</Text>
    </Screen>
  );
}
