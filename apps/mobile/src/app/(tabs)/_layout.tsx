import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../lib/theme";
import { useSession } from "../../lib/session";
import { fonts } from "../../lib/fonts";

const TABS: { name: string; title: string; icon: keyof typeof Ionicons.glyphMap; module?: string }[] = [
  { name: "index", title: "Home", icon: "home" },
  { name: "see", title: "See", icon: "camera", module: "recognition" },
  { name: "today", title: "Today", icon: "calendar", module: "reminders" },
  { name: "call", title: "Call", icon: "call", module: "calls" },
  { name: "safe", title: "Safe", icon: "shield-checkmark" },
  { name: "me", title: "Me", icon: "person-circle" },
];

export default function TabsLayout() {
  const { moduleOn } = useSession();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentDeep,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontFamily: fonts.bold },
        tabBarStyle: { height: 76, paddingTop: 8, paddingBottom: 14, borderTopWidth: 0, backgroundColor: "#fff" },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            href: tab.module && !moduleOn(tab.module) ? null : undefined,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? tab.icon : (`${tab.icon}-outline` as keyof typeof Ionicons.glyphMap)} size={24} color={typeof color === "string" ? color : colors.muted} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
