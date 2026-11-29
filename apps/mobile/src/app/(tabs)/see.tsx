import { useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as Speech from "expo-speech";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { apiUrl, postJson, USER_ID_HEADER, type ObjectScanResponse, type RecognitionResponse } from "../../lib/api";
import { useSession } from "../../lib/session";
import { ui } from "../../lib/theme";

const LABEL_PREFIX = "memorycue:object:";

export default function SeeScreen() {
  const { userId, language } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [zoom, setZoom] = useState(0);
  const [mode, setMode] = useState<"idle" | "faces" | "labels">("idle");
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const camera = useRef<CameraView | null>(null);
  const lastLabel = useRef<string | null>(null);

  function say(text: string) {
    setAnswer(text);
    Speech.stop();
    Speech.speak(text, { language: language === "ar" ? "ar" : "en" });
  }

  async function whoIsThis() {
    if (!camera.current || busy) return;
    setBusy(true);
    setMode("faces");
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.6, skipProcessing: true });
      const body = new FormData();
      if (Platform.OS === "web") {
        const blob = await (await fetch(photo.uri)).blob();
        body.append("image", blob, "frame.jpg");
      } else {
        body.append("image", { uri: photo.uri, name: "frame.jpg", type: "image/jpeg" } as unknown as Blob);
      }
      const response = await fetch(`${apiUrl()}/api/face/recognize`, { method: "POST", headers: { [USER_ID_HEADER]: String(userId) }, body });
      if (!response.ok) throw new Error("The face could not be checked.");
      const result = (await response.json()) as RecognitionResponse;
      say(
        result.recognized && result.name
          ? language === "ar" ? `هذا ${result.name}${result.relationship ? `، ${result.relationship}` : ""}.` : `This is ${result.name}${result.relationship ? `, your ${result.relationship.toLowerCase()}` : ""}.`
          : language === "ar" ? "لا أعرف هذا الشخص من الأشخاص المحفوظين." : "I don't recognise this person from the people your caregiver saved.",
      );
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : "The face could not be checked.");
    } finally {
      setBusy(false);
      setMode("idle");
    }
  }

  async function onBarcode(result: BarcodeScanningResult) {
    if (mode !== "labels" || busy) return;
    const label = result.data;
    if (!label.startsWith(LABEL_PREFIX) || lastLabel.current === label) return;
    lastLabel.current = label;
    setBusy(true);
    try {
      const scan = await postJson<ObjectScanResponse>("/api/objects/scan", userId, { label, language });
      say(scan.answer);
    } catch {
      setAnswer("The label could not be checked.");
    } finally {
      setBusy(false);
      setMode("idle");
      setTimeout(() => { lastLabel.current = null; }, 3000);
    }
  }

  if (!permission) return <Screen title="See"><Text style={ui.body}>Checking camera permission…</Text></Screen>;
  if (!permission.granted) {
    return (
      <Screen title="See">
        <Text style={ui.body}>MemoryCue needs the camera to recognise people your caregiver enrolled and labels on your things.</Text>
        <BigButton label="Allow camera" onPress={() => void requestPermission()} />
      </Screen>
    );
  }

  return (
    <Screen title={language === "ar" ? "انظر" : "See"}>
      <View style={styles.viewfinder}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          zoom={zoom}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={mode === "labels" ? (result) => void onBarcode(result) : undefined}
        />
        {answer && (
          <View style={styles.lensCard}>
            <Text style={styles.lensText}>{answer}</Text>
          </View>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <BigButton label={busy && mode === "faces" ? "Checking…" : "Who is this?"} onPress={() => void whoIsThis()} disabled={busy} style={{ flex: 1 }} />
        <BigButton label={mode === "labels" ? "Point at the label…" : "What is this?"} secondary onPress={() => { setAnswer(null); setMode(mode === "labels" ? "idle" : "labels"); }} disabled={busy} style={{ flex: 1 }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <BigButton label="Zoom −" secondary onPress={() => setZoom((z) => Math.max(0, +(z - 0.25).toFixed(2)))} disabled={zoom === 0} style={{ flex: 1 }} />
        <Text style={[ui.body, { alignSelf: "center" }]}>{Math.round(1 + zoom * 3)}×</Text>
        <BigButton label="Zoom +" secondary onPress={() => setZoom((z) => Math.min(1, +(z + 0.25).toFixed(2)))} disabled={zoom === 1} style={{ flex: 1 }} />
      </View>
      {answer && <BigButton label="Clear" secondary onPress={() => setAnswer(null)} />}
      <Text style={ui.muted}>
        Who is this? checks one photo against people your caregiver enrolled and does not save it. What is this? reads a MemoryCue QR label on the phone and sends only the label&apos;s code.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewfinder: { aspectRatio: 3 / 4, borderRadius: 20, overflow: "hidden", backgroundColor: "#111" },
  lensCard: { position: "absolute", left: 16, right: 16, bottom: 16, backgroundColor: "rgba(17,24,39,0.82)", borderRadius: 14, padding: 14 },
  lensText: { color: "#fff", fontSize: 20, lineHeight: 28 },
});
