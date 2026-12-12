import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { theme } from "@/theme";

interface StateViewProps {
  kind: "loading" | "error" | "empty";
  label?: string;
  loadingColor?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  retryAccessibilityLabel?: string;
  children?: ReactNode;
}

export function StateView({
  kind,
  label,
  loadingColor = theme.colors.violet,
  message,
  onRetry,
  retryLabel = "Încearcă din nou",
  retryAccessibilityLabel,
  children,
}: StateViewProps) {
  return (
    <View style={styles.container}>
      {kind === "loading" ? (
        <>
          <ActivityIndicator color={loadingColor} />
          <Text accessibilityRole="progressbar" style={styles.text}>{label}</Text>
        </>
      ) : kind === "error" ? (
        <>
          <Icon name="exclamationmark.triangle" size={28} color={theme.colors.danger} />
          <Text accessibilityRole="alert" style={styles.text}>{message}</Text>
          {children}
          {onRetry ? (
            <Button
              accessibilityLabel={retryAccessibilityLabel}
              label={retryLabel}
              color="neutral"
              onPress={onRetry}
            />
          ) : null}
        </>
      ) : (
        <Text style={styles.text}>{message}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
  },
  text: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 16,
    textAlign: "center",
  },
});
