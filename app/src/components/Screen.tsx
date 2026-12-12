import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useHeaderHeight } from "expo-router/react-navigation";

import { theme } from "@/theme";

interface ScreenProps {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: Edge[];
  headerInset?: boolean;
}

export function Screen({ children, contentStyle, edges = ["right", "bottom", "left"], headerInset = false }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={styles.safeArea}>
      {headerInset ? (
        <HeaderInset contentStyle={contentStyle}>{children}</HeaderInset>
      ) : (
        <View style={[styles.content, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

function HeaderInset({ children, contentStyle }: Pick<ScreenProps, "children" | "contentStyle">) {
  const headerHeight = useHeaderHeight();

  return <View style={[styles.content, contentStyle, { paddingTop: headerHeight }]}>{children}</View>;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.background,
  },
});
