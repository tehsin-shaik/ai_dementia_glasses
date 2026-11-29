import { Text, View } from "react-native";
import { colors } from "../lib/theme";
import { fonts } from "../lib/fonts";

const TINTS = ["#dbeafe", "#fce7f3", "#dcfce7", "#fef3c7", "#ede9fe", "#ffedd5"];

/** Initials on a soft tint; the prototype stores no photos of people. */
export function Avatar({ name, size = 56 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase();
  const tint = TINTS[name.length % TINTS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.36, fontFamily: fonts.bold, color: colors.text }}>{initials}</Text>
    </View>
  );
}
