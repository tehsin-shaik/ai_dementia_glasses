import { Text, View } from "react-native";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { apiUrl, DEMO_PROFILES } from "../../lib/api";
import { useSession } from "../../lib/session";
import { ui } from "../../lib/theme";

const AVAILABILITY = { browser: "Works here", phone: "Uses this phone's sensors", simulated: "Simulated device" } as const;

export default function MeScreen() {
  const { userId, setUserId, language, setLanguage, modules } = useSession();
  return (
    <Screen title="Me">
      <View style={ui.card}>
        <Text style={ui.body}>Profile</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {DEMO_PROFILES.map((profile) => (
            <BigButton key={profile.id} label={profile.name} secondary={profile.id !== userId} onPress={() => setUserId(profile.id)} style={{ flex: 1 }} />
          ))}
        </View>
        <Text style={ui.body}>Language</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <BigButton label="English" secondary={language !== "en"} onPress={() => setLanguage("en")} style={{ flex: 1 }} />
          <BigButton label="العربية" secondary={language !== "ar"} onPress={() => setLanguage("ar")} style={{ flex: 1 }} />
        </View>
      </View>
      <View style={ui.card}>
        <Text style={ui.body}>Glasses modules (set by your caregiver)</Text>
        {modules.length === 0 && <Text style={ui.muted}>Not loaded. Is the API reachable at {apiUrl()}?</Text>}
        {modules.map((module) => (
          <View key={module.key} style={{ gap: 2, opacity: module.enabled ? 1 : 0.45 }}>
            <Text style={ui.body}>{module.name}{module.enabled ? "" : " (off)"}</Text>
            <Text style={module.availability === "simulated" ? ui.simulated : ui.badge}>{AVAILABILITY[module.availability]}</Text>
          </View>
        ))}
      </View>
      <Text style={ui.muted}>API: {apiUrl()}. This is a research prototype, not a medical device.</Text>
    </Screen>
  );
}
