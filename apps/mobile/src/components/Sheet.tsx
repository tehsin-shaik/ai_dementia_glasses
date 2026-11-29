import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, ui } from "../lib/theme";

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** A white card over a dimmed page, closed by the × or by tapping outside. */
export function Sheet({ open, onClose, title, children }: Props) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(17,24,39,0.55)", justifyContent: "center", padding: 16 }} onPress={onClose} accessibilityLabel="Close">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable onPress={() => undefined} style={{ backgroundColor: colors.card, borderRadius: 16, maxHeight: "92%" }}>
            <View style={[ui.row, { justifyContent: "space-between", padding: 16, paddingBottom: 8 }]}>
              <Text style={[ui.title, { fontSize: 26, lineHeight: 30 }]}>{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
