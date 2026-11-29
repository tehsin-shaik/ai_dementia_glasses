import { StyleSheet } from "react-native";
import { fonts } from "./fonts";

export const colors = {
  background: "#f2f4f6",
  card: "#ffffff",
  text: "#0f172a",
  muted: "#64748b",
  accent: "#1f8a5b",
  accentDeep: "#166d47",
  accentSoft: "#e3f5ec",
  mint: "#bfe9d3",
  amber: "#f59e0b",
  amberSoft: "#fef3c7",
  danger: "#b42318",
  border: "#e6e9ee",
};

export const gradients = {
  header: ["#dff5ea", "#f7fbf9", "#ffffff"] as const,
  brand: ["#9be7c4", "#2f9e6f"] as const,
};

export const shadow = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
};

/** Large type and tall targets: the wearer may be older or anxious. */
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  title: { fontSize: 30, fontFamily: fonts.bold, color: colors.text, letterSpacing: -0.3 },
  section: { fontSize: 19, fontFamily: fonts.bold, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 24, padding: 20, gap: 10, ...shadow },
  answer: { fontSize: 23, lineHeight: 32, color: colors.text, fontFamily: fonts.semibold },
  button: { minHeight: 56, borderRadius: 999, backgroundColor: colors.text, alignItems: "center", justifyContent: "center", paddingHorizontal: 22 },
  buttonText: { color: "#fff", fontSize: 18, fontFamily: fonts.bold },
  buttonSecondary: { minHeight: 56, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", paddingHorizontal: 22 },
  buttonSecondaryText: { color: colors.text, fontSize: 18, fontFamily: fonts.semibold },
  input: { fontFamily: fonts.regular, minHeight: 58, borderRadius: 999, backgroundColor: colors.card, paddingHorizontal: 22, fontSize: 18, color: colors.text, ...shadow },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: colors.accentSoft, color: colors.accentDeep, fontSize: 13, fontFamily: fonts.bold, overflow: "hidden" },
  simulated: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: colors.amberSoft, color: "#92400e", fontSize: 13, fontFamily: fonts.bold, overflow: "hidden" },
  pill: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  pillText: { fontSize: 16, fontFamily: fonts.semibold, color: colors.text },
});
