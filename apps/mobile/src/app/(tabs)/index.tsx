import { useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import * as Speech from "expo-speech";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { postJson, type QueryResponse } from "../../lib/api";
import { useSession } from "../../lib/session";
import { ui } from "../../lib/theme";

const SUGGESTIONS = {
  en: ["Where are my keys?", "What was I just doing?", "What am I doing today?"],
  ar: ["أين مفاتيحي؟", "ماذا كنت أفعل؟", "ماذا سأفعل اليوم؟"],
};

export default function AskScreen() {
  const { userId, language } = useSession();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(text = question) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await postJson<QueryResponse>("/api/query", userId, { question: trimmed, language });
      setResult(response);
      Speech.stop();
      Speech.speak(response.answer, { language: language === "ar" ? "ar" : "en" });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The question could not be answered.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title={language === "ar" ? "اسأل" : "Ask"}>
      <TextInput
        style={ui.input}
        value={question}
        onChangeText={setQuestion}
        placeholder={language === "ar" ? "اكتب سؤالك" : "Type your question"}
        returnKeyType="send"
        onSubmitEditing={() => void ask()}
        accessibilityLabel="Question"
      />
      <BigButton label={busy ? "…" : language === "ar" ? "اسأل" : "Ask"} onPress={() => void ask()} disabled={busy || !question.trim()} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {SUGGESTIONS[language].map((text) => (
          <BigButton key={text} label={text} secondary onPress={() => { setQuestion(text); void ask(text); }} style={{ minHeight: 44 }} />
        ))}
      </View>
      {busy && <ActivityIndicator />}
      {error && <Text style={[ui.body, { color: "#b42318" }]} accessibilityRole="alert">{error}</Text>}
      {result && (
        <View style={ui.card} accessibilityLiveRegion="polite">
          <Text style={ui.answer}>{result.answer}</Text>
          {result.evidence.length > 0 ? (
            <View style={{ gap: 4 }}>
              {result.evidence.map((item) => (
                <Text key={item.source_id} style={ui.muted}>{item.label}: {item.detail}</Text>
              ))}
            </View>
          ) : (
            <Text style={ui.muted}>{language === "ar" ? "لا يوجد سجل محفوظ لهذا." : "Nothing saved supports more than this."}</Text>
          )}
        </View>
      )}
    </Screen>
  );
}
