import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";
import { ui } from "../lib/theme";

type Props = { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string };

export function BigButton({ label, onPress, secondary, disabled, style, testID }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [secondary ? ui.buttonSecondary : ui.button, { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      <Text style={secondary ? ui.buttonSecondaryText : ui.buttonText}>{label}</Text>
    </Pressable>
  );
}
