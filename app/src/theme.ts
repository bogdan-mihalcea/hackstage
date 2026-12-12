// The Festival palette matches the web studio's .theme-festival tokens.
const colors = {
  background: "#000000",
  surface: "#0C0C0C",
  raised: "#1F2327",
  border: "#2A2D2A",
  studioBorder: "#2D422F",
  text: "#FDFDFD",
  muted: "#A2A2A2",
  artist: "#00FE00",
  onAccent: "#08140A",
  fan: "#DC0EF6",
  fanText: "#E858FA",
  ai: "#5FD4DE",
  aiSolid: "#2AA3AD",
  danger: "#FF6B6B",
  record: "#F13D58",
  mediaScrim: "#000000D9",
  glass: "#1F2327DB",
} as const;

const fonts = {
  title: "Unbounded_900Black",
  titleSemi: "Unbounded_700Bold",
  body: "BricolageGrotesque_600SemiBold",
  emphasis: "BricolageGrotesque_800ExtraBold",
} as const;

export const theme = {
  colors,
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
    md: 18,
    pill: 999,
  },
  fonts,
  type: {
    title: { fontFamily: fonts.title, fontSize: 26, lineHeight: 34, letterSpacing: -0.8 },
    heading: { fontFamily: fonts.titleSemi, fontSize: 17, lineHeight: 24, letterSpacing: -0.35 },
    label: { fontFamily: fonts.titleSemi, fontSize: 12, lineHeight: 17 },
    overline: {
      fontFamily: fonts.titleSemi,
      fontSize: 11,
      lineHeight: 16,
      letterSpacing: 0.6,
      textTransform: "uppercase",
    },
  },
} as const;
