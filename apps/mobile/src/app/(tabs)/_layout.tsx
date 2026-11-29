import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "../../lib/theme";
import { useSession } from "../../lib/session";

const TABS: { name: string; title: string; icon: string; module?: string }[] = [
  { name: "index", title: "Ask", icon: "?" },
  { name: "see", title: "See", icon: "◉", module: "recognition" },
  { name: "today", title: "Today", icon: "◷", module: "reminders" },
  { name: "call", title: "Call", icon: "☏", module: "calls" },
  { name: "safe", title: "Safe", icon: "⌂" },
  { name: "me", title: "Me", icon: "☺" },
];

export default function TabsLayout() {
  const { moduleOn } = useSession();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 13, fontWeight: "600" },
        tabBarStyle: { height: 72, paddingTop: 8, paddingBottom: 12 },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            href: tab.module && !moduleOn(tab.module) ? null : undefined,
            tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>{tab.icon}</Text>,
          }}
        />
      ))}
    </Tabs>
  );
}
