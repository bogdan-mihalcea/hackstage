import { Platform } from "react-native";

const systemFont = Platform.select({
  ios: "System",
  android: "sans-serif",
  default: "System",
}) ?? "System";

export const theme = {
  colors: {
    background: "#140A26",
    surface: "#1F1238",
    border: "#32204F",
    text: "#F4F0FF",
    muted: "#A89CC8",
    lime: "#C6F432",
    violet: "#8B5CF6",
    pink: "#FF5FA2",
    danger: "#FF6B6B",
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radii: {
    sm: 10,
    md: 16,
    lg: 24,
    pill: 999,
  },
  fonts: {
    title: systemFont,
    body: systemFont,
  },
} as const;
