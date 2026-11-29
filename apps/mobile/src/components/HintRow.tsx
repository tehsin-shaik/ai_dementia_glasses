import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../lib/theme";
import { fonts } from "../lib/fonts";

type Props = { time: string; title: string; detail?: string; tag?: string; done?: boolean; onPress?: () => void; onRemove?: () => void };

/** One line of the day: time on the left, a tinted bar with the title, a small tag on the right. */
export function HintRow({ time, title, detail, tag, done, onPress, onRemove }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ width: 54, fontSize: 10, fontFamily: fonts.semibold, color: colors.muted }}>{time}</Text>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34, paddingHorizontal: 10, borderRadius: 8, backgroundColor: done ? colors.greenSoft : "#ffffff", borderWidth: 1, borderColor: colors.border }}>
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, fontFamily: fonts.semibold, color: colors.text, textDecorationLine: done ? "line-through" : "none" }}>
          {title}{detail ? <Text style={{ fontFamily: fonts.regular, color: colors.muted }}>  {detail}</Text> : null}
        </Text>
        {tag && <Text style={{ fontSize: 10, fontFamily: fonts.medium, color: colors.muted }}>{tag}</Text>}
        {onRemove && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Dismiss ${title}`} hitSlop={8} onPress={onRemove}>
            <Ionicons name="close-circle" size={16} color={colors.danger} />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}
