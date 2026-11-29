import { StyleSheet } from "react-native";
import { fonts } from "./fonts";

/** The website's palette: sage-to-cream ground, ink text, teal for cues, one dark button. */
export const colors = {
  background: "#f3efe6",
  card: "#ffffff",
  text: "#1c2624",
  muted: "#5c6b66",
  faint: "#8e9a95",
  accent: "#397f75",
  accentSoft: "#dfeee9",
  accentDeep: "#1d514b",
  green: "#0f6f5c",
  greenSoft: "#e3f5ec",
  amber: "#9a5b00",
  amberSoft: "#fff1d6",
  danger: "#b85d49",
  dangerSoft: "#f8e4df",
  border: "rgba(28, 38, 36, 0.08)",
  dark: "#1c2624",
};

export const gradient = ["#c9d9d0", "#e6e9df", "#f3efe6"] as const;

export const shadow = {
  shadowColor: "#1c2624",
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 3,
};

/** Serif titles, compact Inter text, white window-style cards, squared buttons. */
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 18, paddingBottom: 40 },
  title: { fontSize: 34, lineHeight: 38, fontFamily: fonts.serif, color: colors.text, letterSpacing: -0.5 },
  section: { fontSize: 15, fontFamily: fonts.bold, color: colors.text },
  label: { fontSize: 12, fontFamily: fonts.semibold, color: colors.muted },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.border, ...shadow },
  answer: { fontSize: 19, lineHeight: 27, color: colors.text, fontFamily: fonts.semibold },
  button: { minHeight: 46, borderRadius: 10, backgroundColor: colors.dark, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  buttonText: { color: "#fff", fontSize: 15, fontFamily: fonts.semibold },
  buttonSecondary: { minHeight: 46, borderRadius: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, ...shadow, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  buttonSecondaryText: { color: colors.text, fontSize: 15, fontFamily: fonts.semibold },
  input: { fontFamily: fonts.regular, minHeight: 44, borderRadius: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, ...shadow, paddingHorizontal: 14, fontSize: 14, color: colors.text },
  badge: { alignSelf: "flex-start", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.accentSoft, color: colors.accentDeep, fontSize: 11, fontFamily: fonts.semibold, overflow: "hidden" },
  simulated: { alignSelf: "flex-start", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.amberSoft, color: colors.amber, fontSize: 11, fontFamily: fonts.semibold, overflow: "hidden" },
  pill: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: "rgba(255,255,255,0.8)", borderWidth: 1, borderColor: colors.border },
  pillText: { fontSize: 13, fontFamily: fonts.medium, color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
});
