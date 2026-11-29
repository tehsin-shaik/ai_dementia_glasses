import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { colors, gradients, shadow } from "../lib/theme";
import { useSession } from "../lib/session";
import { DEMO_PROFILES } from "../lib/api";
import { fonts } from "../lib/fonts";

function greeting(language: "en" | "ar"): string {
  const hour = new Date().getHours();
  if (language === "ar") return hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء الخير";
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function Header({ title, subtitle }: { title?: string; subtitle?: string }) {
  const { userId, language } = useSession();
  const router = useRouter();
  const name = DEMO_PROFILES.find((profile) => profile.id === userId)?.name ?? "";
  return (
    <LinearGradient colors={gradients.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 20, gap: 14, ...shadow }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <LinearGradient colors={gradients.brand} style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff", fontSize: 22, fontFamily: fonts.bold }}>{name.slice(0, 1)}</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, color: colors.muted, fontFamily: fonts.regular }}>{greeting(language)}</Text>
          <Text style={{ fontSize: 24, fontFamily: fonts.bold, color: colors.text }}>{name}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Today's reminders" onPress={() => router.push("/(tabs)/today")} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", ...shadow }}>
          <Ionicons name="notifications-outline" size={24} color={colors.text} />
        </Pressable>
      </View>
      {title && <Text style={{ fontSize: 30, fontFamily: fonts.bold, color: colors.text, letterSpacing: -0.3 }}>{title}</Text>}
      {subtitle && <Text style={{ fontSize: 16, lineHeight: 23, color: colors.muted, fontFamily: fonts.regular }}>{subtitle}</Text>}
    </LinearGradient>
  );
}
