import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { Accelerometer } from "expo-sensors";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { useSession } from "../../lib/session";
import { predictActivity, SAMPLE_HZ, WINDOW_SAMPLES, type ActivityClass } from "../../lib/motionModel";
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

/**
 * Activity from phone acceleration: the classifier trained in research/motion (see docs/EVALUATION.md)
 * describes movement in words; a separate threshold notes a sharp jolt. Neither is fall detection.
 */
const ACTIVITY_WORDS: Record<ActivityClass, { label: string; note: string }> = {
  still: { label: "Still", note: "Sitting, standing or lying with little movement." },
  walking: { label: "Walking", note: "Steady walking." },
  stairs: { label: "On stairs", note: "Movement that looks like going up or down stairs." },
  vigorous: { label: "Moving fast", note: "Jogging or hurried movement." },
};

type MotionReading = { label: string; note: string; confidence: number | null };

function describeMotion(window: number[][]): MotionReading {
  if (window.length < WINDOW_SAMPLES) return { label: "Listening…", note: "Collecting a few seconds of movement.", confidence: null };
  const peak = Math.max(...window.map(([x, y, z]) => Math.sqrt(x * x + y * y + z * z)));
  if (peak > 2.5) return { label: "Sudden movement", note: "A sharp jolt was noticed. If you fell, please call someone.", confidence: null };
  const prediction = predictActivity(window);
  return { ...ACTIVITY_WORDS[prediction.label], confidence: prediction.probabilities[prediction.label] };
}

export default function SafeScreen() {
  const { moduleOn } = useSession();
  const [fix, setFix] = useState<Fix | null>(null);
  const [home, setHome] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [motion, setMotion] = useState<MotionReading>(describeMotion([]));
  const samples = useRef<number[][]>([]);
  const sinceLastRun = useRef(0);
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
    Accelerometer.setUpdateInterval(1000 / SAMPLE_HZ);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      samples.current = [...samples.current.slice(-(WINDOW_SAMPLES - 1)), [x, y, z]];
      sinceLastRun.current += 1;
      if (sinceLastRun.current >= WINDOW_SAMPLES / 2) {
        sinceLastRun.current = 0;
        setMotion(describeMotion(samples.current));
      }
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
              <Text style={ui.muted}>{motion.note}{motion.confidence !== null ? ` (${Math.round(motion.confidence * 100)}% sure)` : ""}</Text>
            </>
          )}
          <Text style={ui.muted}>A small model trained on public phone-accelerometer data (93% on held-out people, about 75–79% when the phone is worn somewhere new) names the movement; a separate threshold notes jolts. Not fall detection.</Text>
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
