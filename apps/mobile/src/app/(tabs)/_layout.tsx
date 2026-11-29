import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../lib/theme";
import { useSession } from "../../lib/session";
import { fonts } from "../../lib/fonts";

const TABS: { name: string; title: string; icon: keyof typeof Ionicons.glyphMap; module?: string; hidden?: boolean }[] = [
  { name: "index", title: "Home", icon: "home" },
  { name: "reminders", title: "Reminders", icon: "notifications", module: "reminders" },
  { name: "memories", title: "Memories", icon: "heart" },
  { name: "see", title: "See", icon: "camera", module: "recognition", hidden: true },
  { name: "call", title: "Call", icon: "call", module: "calls", hidden: true },
  { name: "safe", title: "Safe", icon: "shield-checkmark", hidden: true },
];

export default function TabsLayout() {
  const { moduleOn } = useSession();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 10, fontFamily: fonts.medium },
        tabBarStyle: { height: 68, paddingTop: 8, paddingBottom: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: "#fbfaf6" },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            href: tab.hidden || (tab.module && !moduleOn(tab.module)) ? null : undefined,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? tab.icon : (`${tab.icon}-outline` as keyof typeof Ionicons.glyphMap)} size={22} color={typeof color === "string" ? color : colors.faint} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
