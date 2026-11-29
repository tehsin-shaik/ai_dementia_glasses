import { InstrumentSerif_400Regular } from "@expo-google-fonts/instrument-serif";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";

/** The website's pair: Instrument Serif for titles, Inter for everything else. */
export const fontAssets = { InstrumentSerif_400Regular, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold };

export const fonts = {
  serif: "InstrumentSerif_400Regular",
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;
