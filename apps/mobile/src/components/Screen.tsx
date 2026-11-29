import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Header } from "./Header";
import { gradient, ui } from "../lib/theme";

export function Screen({ title, subtitle, back, right, hideSettings, children }: { title: string; subtitle?: string; back?: () => void; right?: ReactNode; hideSettings?: boolean; children: ReactNode }) {
  return (
    <SafeAreaView style={ui.screen} edges={["top", "left", "right"]}>
      <LinearGradient colors={[...gradient]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <Header title={title} subtitle={subtitle} back={back} right={right} hideSettings={hideSettings} />
        <View style={{ gap: 18 }}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}
