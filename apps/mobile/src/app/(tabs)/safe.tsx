import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { Accelerometer } from "expo-sensors";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { useSession } from "../../lib/session";
import { colors, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";

type Fix = { latitude: number; longitude: number; accuracy: number | null; at: Date };

function distanceMetres(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const r = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/** Activity from phone acceleration: a rule-based baseline, not a trained model and not fall detection. */
function describeMotion(magnitudes: number[]): { label: string; note: string } {
  if (magnitudes.length < 10) return { label: "Listening…", note: "Collecting a few seconds of movement." };
  const mean = magnitudes.reduce((sum, value) => sum + value, 0) / magnitudes.length;
  const variance = magnitudes.reduce((sum, value) => sum + (value - mean) ** 2, 0) / magnitudes.length;
  const spread = Math.sqrt(variance);
  const peak = Math.max(...magnitudes);
  if (peak > 2.5) return { label: "Sudden movement", note: "A sharp jolt was noticed. If you fell, please call someone." };
  if (spread < 0.03) return { label: "Still", note: "Little movement for a while." };
  if (spread < 0.25) return { label: "Light movement", note: "Sitting or standing with small movements." };
  return { label: "Walking", note: "Steady movement." };
}

export default function SafeScreen() {
  const { moduleOn } = useSession();
  const [fix, setFix] = useState<Fix | null>(null);
  const [home, setHome] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [motion, setMotion] = useState(describeMotion([]));
  const samples = useRef<number[]>([]);
  const [vitalsTick, setVitalsTick] = useState(0);

  useEffect(() => {
    if (!moduleOn("tracker")) return;
    let subscription: Location.LocationSubscription | null = null;
    (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationError("Location permission was not given, so the tracker is off.");
        return;
      }
      subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 5 }, (position) => {
        setFix({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, at: new Date(position.timestamp) });
      });
    })().catch(() => setLocationError("Location is not available on this device."));
    return () => subscription?.remove();
  }, [moduleOn]);

  useEffect(() => {
    if (!moduleOn("motion") || Platform.OS === "web") return;
    Accelerometer.setUpdateInterval(200);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      samples.current = [...samples.current.slice(-49), magnitude];
      setMotion(describeMotion(samples.current));
    });
    return () => subscription.remove();
  }, [moduleOn]);

  useEffect(() => {
    const id = setInterval(() => setVitalsTick((tick) => tick + 1), 5000);
    return () => clearInterval(id);
  }, []);

  const awayMetres = fix && home ? distanceMetres(fix, home) : null;
  const simulatedHeartRate = 66 + Math.round(4 * Math.sin(vitalsTick / 3));
  const simulatedTemperature = (36.6 + 0.1 * Math.sin(vitalsTick / 7)).toFixed(1);

  return (
    <Screen title="Safe">
      {moduleOn("tracker") && (
        <View style={ui.card}>
          <Text style={ui.badge}>Location tracker · this phone&apos;s GPS</Text>
          {locationError ? (
            <Text style={ui.body}>{locationError}</Text>
          ) : fix ? (
            <>
              <Text style={ui.body}>
                {awayMetres === null
                  ? "Location found."
                  : awayMetres < 50
                    ? "You are at your safe place."
                    : `You are about ${Math.round(awayMetres)} m from your safe place.`}
              </Text>
              <Text style={ui.muted}>
                {fix.latitude.toFixed(5)}, {fix.longitude.toFixed(5)}{fix.accuracy ? ` (±${Math.round(fix.accuracy)} m)` : ""} at {fix.at.toLocaleTimeString()}
              </Text>
              <BigButton label={home ? "Set this as my safe place again" : "Set this as my safe place"} secondary onPress={() => setHome({ latitude: fix.latitude, longitude: fix.longitude })} />
            </>
          ) : (
            <Text style={ui.body}>Finding your location…</Text>
          )}
          <Text style={ui.muted}>The safe place is kept on this phone only. Leaving it is a gentle note here, not an emergency alert.</Text>
        </View>
      )}
      {moduleOn("motion") && (
        <View style={ui.card}>
          <Text style={ui.badge}>Activity · this phone&apos;s motion sensors</Text>
          {Platform.OS === "web" ? (
            <Text style={ui.body}>Motion sensors are read on a phone, not in a browser.</Text>
          ) : (
            <>
              <Text style={ui.answer}>{motion.label}</Text>
              <Text style={ui.muted}>{motion.note}</Text>
            </>
          )}
          <Text style={ui.muted}>A simple rule on acceleration, not a trained model and not fall detection.</Text>
        </View>
      )}
      {moduleOn("vitals") && (
        <View style={ui.card}>
          <Text style={ui.simulated}>Vital signs · simulated companion device</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { icon: "heart" as const, value: `${simulatedHeartRate}`, unit: "bpm", label: "Heart rate", tint: "#fee2e2", color: "#dc2626" },
              { icon: "thermometer" as const, value: simulatedTemperature, unit: "°C", label: "Temp.", tint: "#ffedd5", color: "#ea580c" },
              { icon: "moon" as const, value: "7h 10", unit: "min", label: "Sleep", tint: "#e0e7ff", color: "#4f46e5" },
            ].map((stat) => (
              <View key={stat.label} style={{ flex: 1, borderRadius: 18, backgroundColor: stat.tint, padding: 12, gap: 6 }}>
                <Ionicons name={stat.icon} size={20} color={stat.color} />
                <Text style={{ fontSize: 22, fontFamily: fonts.bold, color: colors.text }}>{stat.value} <Text style={{ fontSize: 13, color: colors.muted, fontFamily: fonts.regular }}>{stat.unit}</Text></Text>
                <Text style={{ fontSize: 13, color: colors.muted, fontFamily: fonts.regular }}>{stat.label}</Text>
              </View>
            ))}
          </View>
          <Text style={ui.muted}>These numbers are made up by the prototype. No sensor is connected and nothing here is medical monitoring.</Text>
        </View>
      )}
    </Screen>
  );
}
