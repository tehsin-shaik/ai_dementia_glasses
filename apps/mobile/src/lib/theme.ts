import { StyleSheet } from "react-native";

export const colors = {
  background: "#f6f7f9",
  card: "#ffffff",
  text: "#111827",
  muted: "#5b6472",
  accent: "#0f766e",
  accentSoft: "#d1f0ec",
  danger: "#b42318",
  border: "#e4e7ec",
};

/** Large type and 48px targets: the wearer may be older or anxious. */
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: "600", color: colors.text },
  body: { fontSize: 18, lineHeight: 26, color: colors.text },
  muted: { fontSize: 15, lineHeight: 22, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, gap: 10, borderWidth: 1, borderColor: colors.border },
  answer: { fontSize: 22, lineHeight: 30, color: colors.text },
  button: { minHeight: 52, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  buttonText: { color: "#fff", fontSize: 18, fontWeight: "600" },
  buttonSecondary: { minHeight: 52, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  buttonSecondaryText: { color: colors.accent, fontSize: 18, fontWeight: "600" },
  input: { minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 16, fontSize: 18, color: colors.text },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.accentSoft, color: colors.accent, fontSize: 13, fontWeight: "600" },
  simulated: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: "#fef3c7", color: "#92400e", fontSize: 13, fontWeight: "600" },
});
