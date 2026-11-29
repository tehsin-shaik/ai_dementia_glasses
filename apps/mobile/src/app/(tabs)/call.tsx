import { useCallback, useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { BigButton } from "../../components/BigButton";
import { Screen } from "../../components/Screen";
import { getJson, type Contact } from "../../lib/api";
import { useSession } from "../../lib/session";
import { ui } from "../../lib/theme";

export default function CallScreen() {
  const { userId, language } = useSession();
  const [contacts, setContacts] = useState<Contact[] | null>(null);

  const load = useCallback(async () => {
    try {
      setContacts(await getJson<Contact[]>("/api/contacts", userId));
    } catch {
      setContacts([]);
    }
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return (
    <Screen title={language === "ar" ? "اتصل بأحبائك" : "Call a loved one"}>
      <Text style={ui.muted}>
        {language === "ar"
          ? "الأرقام أدخلها مقدم الرعاية. الضغط يفتح تطبيق الهاتف."
          : "Numbers were entered by your caregiver. Tapping opens your phone's dialler."}
      </Text>
      {contacts?.length === 0 && <Text style={ui.body}>No phone numbers are saved yet.</Text>}
      {contacts?.map((contact) => (
        <View key={contact.id} style={ui.card}>
          <Text style={ui.answer}>{contact.name}</Text>
          <Text style={ui.muted}>{contact.relationship}</Text>
          <BigButton label={`Call ${contact.name}`} onPress={() => void Linking.openURL(`tel:${contact.phone.replace(/[^+0-9]/g, "")}`)} />
        </View>
      ))}
    </Screen>
  );
}
