import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, shadow } from "../lib/theme";
import { fonts } from "../lib/fonts";

type Props = { icon: keyof typeof Ionicons.glyphMap; label: string; tint: string; onPress: () => void };

export function IconTile({ icon, label, tint, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 10, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", ...shadow }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={26} color="#fff" />
        </View>
      </View>
      <Text style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.text, textAlign: "center" }} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}
