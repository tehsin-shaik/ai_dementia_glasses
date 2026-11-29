import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, ui } from "../lib/theme";
import { fonts } from "../lib/fonts";

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** A month grid; days with something planned get a dot, today a filled circle. */
export function Calendar({ marked, today }: { marked: string[]; today: Date }) {
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const first = cursor.getDay();
  const count = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array<null>(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const key = (day: number) => `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const isToday = (day: number) => cursor.getFullYear() === today.getFullYear() && cursor.getMonth() === today.getMonth() && day === today.getDate();
  return (
    <View style={[ui.card, { gap: 8 }]}>
      <View style={[ui.row, { justifyContent: "space-between" }]}>
        <Text style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.accent }}>{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
        <View style={ui.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><Ionicons name="chevron-back" size={16} color={colors.muted} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><Ionicons name="chevron-forward" size={16} color={colors.muted} /></Pressable>
        </View>
      </View>
      <View style={{ flexDirection: "row" }}>
        {DAYS.map((day) => <Text key={day} style={{ flex: 1, textAlign: "center", fontSize: 9, fontFamily: fonts.semibold, color: colors.faint }}>{day}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={{ flexDirection: "row" }}>
          {cells.slice(row * 7, row * 7 + 7).map((day, col) => (
            <View key={col} style={{ flex: 1, alignItems: "center", height: 30, justifyContent: "center" }}>
              {day !== null && (
                <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: isToday(day) ? colors.accentSoft : "transparent" }}>
                  <Text style={{ fontSize: 12, fontFamily: isToday(day) ? fonts.bold : fonts.regular, color: isToday(day) ? colors.accentDeep : colors.muted }}>{day}</Text>
                  {marked.includes(key(day)) && <View style={{ position: "absolute", bottom: 1, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent }} />}
                </View>
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
