import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, ui } from "../lib/theme";
import { fonts } from "../lib/fonts";

type Props = { title: string; subtitle?: string; back?: () => void; right?: React.ReactNode; hideSettings?: boolean };

/** Page title with the settings gear on the right, as on every tab. */
export function Header({ title, subtitle, back, right, hideSettings }: Props) {
  return (
    <View style={{ gap: 2 }}>
      <View style={[ui.row, { justifyContent: "space-between" }]}>
        <View style={[ui.row, { flex: 1 }]}>
          {back && (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={[ui.pill, ui.row, { paddingVertical: 6, paddingHorizontal: 10 }]}>
              <Ionicons name="arrow-back" size={16} color={colors.text} />
              <Text style={ui.pillText}>Back</Text>
            </Pressable>
          )}
          {!back && <Text style={ui.title}>{title}</Text>}
        </View>
        {right}
        {!hideSettings && (
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push("/settings")} style={{ alignItems: "center", gap: 2 }}>
            <Ionicons name="settings-outline" size={22} color={colors.text} />
            <Text style={{ fontSize: 10, fontFamily: fonts.medium, color: colors.muted }}>Settings</Text>
          </Pressable>
        )}
      </View>
      {subtitle && <Text style={ui.muted}>{subtitle}</Text>}
    </View>
  );
}
