import { SymbolView } from "expo-symbols";

import { theme } from "@/theme";

interface IconProps {
  name: Parameters<typeof SymbolView>[0]["name"];
  size?: number;
  color?: string;
  weight?: Parameters<typeof SymbolView>[0]["weight"];
}

export function Icon({ name, size = 20, color = theme.colors.text, weight }: IconProps) {
  return (
    <SymbolView
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      name={name}
      size={size}
      tintColor={color}
      weight={weight}
    />
  );
}
