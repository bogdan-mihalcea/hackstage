import { Platform } from "react-native";

const systemFont = Platform.select({
  ios: "System",
  android: "sans-serif",
  default: "System",
}) ?? "System";

export const theme = {
  // Same values as the web studio's tokens in web/resources/css/app.css.
  colors: {
    background: "#130B26",
    surface: "#1D1338",
    raised: "#281B4A",
    border: "rgba(255, 255, 255, 0.1)",
    text: "#F5F1FF",
    muted: "#B8ADD6",
    lime: "#C8F73A",
    onLime: "#130B26",
    violet: "#B39DFF",
    violetSolid: "#7C4DFF",
    pink: "#FF7AB8",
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
    title: "BricolageGrotesque_800ExtraBold",
    titleSemi: "BricolageGrotesque_600SemiBold",
    body: systemFont,
  },
} as const;
