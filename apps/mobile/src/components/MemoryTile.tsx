import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { mediaUrl, type MemoryListItem } from "../lib/api";
import { colors } from "../lib/theme";
import { fonts } from "../lib/fonts";
import { timeLabel } from "../lib/format";

const TINTS = ["#dbeafe", "#dcfce7", "#fef3c7", "#fce7f3", "#ede9fe"];

/** A square thumbnail with a two-line caption; moments without a photo get a soft tint and a glyph. */
export function MemoryTile({ item, width = 78, onPress }: { item: MemoryListItem; width?: number; onPress?: () => void }) {
  const src = mediaUrl(item.image_url);
  const caption = item.title ? item.title[0].toUpperCase() + item.title.slice(1) : item.description;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ width, gap: 4 }}>
      {src ? (
        <Image source={{ uri: src }} style={{ width, height: width, borderRadius: 8, backgroundColor: colors.border }} />
      ) : (
        <View style={{ width, height: width, borderRadius: 8, backgroundColor: TINTS[item.id % TINTS.length], alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="image-outline" size={22} color={colors.muted} />
        </View>
      )}
      <Text numberOfLines={2} style={{ fontSize: 9, lineHeight: 12, fontFamily: fonts.medium, color: colors.text }}>{caption}</Text>
      <Text style={{ fontSize: 9, fontFamily: fonts.regular, color: colors.faint }}>{item.location} · {timeLabel(item.timestamp)}</Text>
    </Pressable>
  );
}
