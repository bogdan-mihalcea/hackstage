import { SymbolView } from "expo-symbols";

import { theme } from "@/theme";

export type IconName = Parameters<typeof SymbolView>[0]["name"];

interface IconProps {
  name: IconName;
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
