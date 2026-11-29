import { useCallback, useEffect, useState } from "react";
import { Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Speech from "expo-speech";
import { Avatar } from "../../components/Avatar";
import { MemoryTile } from "../../components/MemoryTile";
import { Screen } from "../../components/Screen";
import { Sheet } from "../../components/Sheet";
import { apiUrl, getJson, USER_ID_HEADER, type MemoryListItem, type Person } from "../../lib/api";
import { useSession } from "../../lib/session";
import { colors, ui } from "../../lib/theme";
import { fonts } from "../../lib/fonts";
import { timeLabel } from "../../lib/format";

const FAMILY = /daughter|son|wife|husband|mother|father|sister|brother|grand|niece|nephew|aunt|uncle|cousin|partner/i;

function AddButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}>
      <Ionicons name="add" size={20} color={colors.text} />
    </Pressable>
  );
}

export default function MemoriesScreen() {
  const { userId, language } = useSession();
  const [memories, setMemories] = useState<MemoryListItem[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [open, setOpen] = useState<MemoryListItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [moments, listed] = await Promise.allSettled([getJson<MemoryListItem[]>("/api/memories", userId), getJson<Person[]>("/api/people", userId)]);
    setMemories(moments.status === "fulfilled" ? moments.value : []);
    setPeople(listed.status === "fulfilled" ? listed.value : []);
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setError("Photo library permission was not given.");
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets[0]);
  }

  async function save() {
    if (!photo || !title.trim() || !location.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      if (Platform.OS === "web") {
        body.append("image", await (await fetch(photo.uri)).blob(), "memory.jpg");
      } else {
        body.append("image", { uri: photo.uri, name: "memory.jpg", type: photo.mimeType ?? "image/jpeg" } as unknown as Blob);
      }
      body.append("timestamp", new Date().toISOString());
      body.append("location", location.trim());
      body.append("description", note.trim() ? `${title.trim()}. ${note.trim()}` : title.trim());
      body.append("activity", title.trim());
      body.append("source", "uploaded_image");
      const response = await fetch(`${apiUrl()}/api/memories`, { method: "POST", headers: { [USER_ID_HEADER]: String(userId) }, body });
      if (!response.ok) throw new Error(`The memory could not be saved (${response.status}).`);
      setAdding(false);
      setPhoto(null);
      setTitle("");
      setLocation("");
      setNote("");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The memory could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const ar = language === "ar";
  const family = people.filter((person) => FAMILY.test(person.relationship));
  const friends = people.filter((person) => !FAMILY.test(person.relationship));
  const grid = (list: Person[]) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {list.map((person) => (
        <Pressable key={person.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/person/[id]", params: { id: String(person.id) } })} style={{ width: 72, alignItems: "center", gap: 4 }}>
          <Avatar name={person.name} size={60} />
          <Text numberOfLines={1} style={{ fontSize: 10, fontFamily: fonts.semibold, color: colors.text }}>{person.name}</Text>
          <Text numberOfLines={1} style={{ fontSize: 9, fontFamily: fonts.regular, color: colors.faint }}>{person.relationship}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Screen title={ar ? "الذكريات" : "Memories"}>
      <View style={{ gap: 8 }}>
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={ui.section}>{ar ? "لحظات حديثة" : "Recent Memories"}</Text>
          <AddButton label="Add a memory" onPress={() => setAdding(true)} />
        </View>
        {memories.length === 0 && <Text style={ui.muted}>{ar ? "لا توجد لحظات محفوظة بعد." : "No saved moments yet. Moments appear here after your caregiver reviews them."}</Text>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {memories.slice(0, 12).map((item) => <MemoryTile key={item.id} item={item} onPress={() => setOpen(item)} />)}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <View style={[ui.row, { justifyContent: "space-between" }]}>
          <Text style={ui.section}>{ar ? "الأشخاص" : "People"}</Text>
          <Text style={ui.muted}>{ar ? "يضيفهم مقدم الرعاية" : "Added by your caregiver"}</Text>
        </View>
        {people.length === 0 && <Text style={ui.muted}>{ar ? "لم يُضف أحد بعد." : "No one has been added yet."}</Text>}
        {family.length > 0 && (<><Text style={ui.label}>{ar ? "العائلة" : "Family"}</Text>{grid(family)}</>)}
        {friends.length > 0 && (<><Text style={ui.label}>{ar ? "الأصدقاء" : "Friends"}</Text>{grid(friends)}</>)}
      </View>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.title ? open.title[0].toUpperCase() + open.title.slice(1) : ar ? "لحظة" : "Moment"}>
        {open && (
          <View style={{ gap: 8 }}>
            {open.image_url && <Image source={{ uri: `${apiUrl()}${open.image_url}` }} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.border }} />}
            <Text style={ui.badge}>{timeLabel(open.timestamp)} · {open.location}</Text>
            <Text style={ui.body}>{open.description}</Text>
            {open.episode_title && <Text style={ui.muted}>{open.episode_title}</Text>}
            <Pressable accessibilityRole="button" onPress={() => Speech.speak(open.description, { language: ar ? "ar" : "en" })} style={[ui.row, { alignSelf: "flex-start", gap: 6 }]}>
              <Ionicons name="volume-high-outline" size={16} color={colors.accent} />
              <Text style={{ color: colors.accent, fontFamily: fonts.semibold, fontSize: 13 }}>{ar ? "اسمع" : "Hear it"}</Text>
            </Pressable>
          </View>
        )}
      </Sheet>

      <Sheet open={adding} onClose={() => setAdding(false)} title={ar ? "إضافة ذكرى" : "Add New Memory"}>
        <Text style={ui.label}>{ar ? "صورة" : "Photo *"}</Text>
        <Pressable accessibilityRole="button" onPress={() => void pickPhoto()} style={{ borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, borderRadius: 10, minHeight: 110, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          {photo ? <Image source={{ uri: photo.uri }} style={{ width: "100%", height: 160 }} /> : (
            <View style={{ alignItems: "center", gap: 4 }}>
              <Ionicons name="cloud-upload-outline" size={22} color={colors.muted} />
              <Text style={ui.muted}>{ar ? "اختر صورة" : "Tap to choose a photo"}</Text>
            </View>
          )}
        </Pressable>
        <Text style={ui.label}>{ar ? "العنوان" : "Memory Title *"}</Text>
        <TextInput style={ui.input} value={title} onChangeText={setTitle} placeholder="e.g., Sam's wedding" placeholderTextColor={colors.faint} accessibilityLabel="Memory title" />
        <Text style={ui.label}>{ar ? "المكان" : "Location *"}</Text>
        <TextInput style={ui.input} value={location} onChangeText={setLocation} placeholder="e.g., St. Mary's Church" placeholderTextColor={colors.faint} accessibilityLabel="Location" />
        <Text style={ui.label}>{ar ? "وصف" : "Description"}</Text>
        <TextInput style={[ui.input, { minHeight: 70, paddingTop: 10 }]} multiline value={note} onChangeText={setNote} placeholder="Describe this memory in detail…" placeholderTextColor={colors.faint} accessibilityLabel="Description" />
        {error && <Text style={[ui.muted, { color: colors.danger }]}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={busy || !photo || !title.trim() || !location.trim()} onPress={() => void save()} style={[ui.button, { opacity: busy || !photo || !title.trim() || !location.trim() ? 0.4 : 1 }]}>
          <Text style={ui.buttonText}>{busy ? "Saving…" : ar ? "حفظ" : "Save memory"}</Text>
        </Pressable>
        <Text style={ui.muted}>{ar ? "تظهر الذكرى لمقدم الرعاية للمراجعة." : "Saved with today's time; your caregiver can correct it later."}</Text>
      </Sheet>
    </Screen>
  );
}
