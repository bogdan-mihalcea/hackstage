import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { Variant } from "@/api/types";
import { Button } from "@/components/Button";
import { KitQr } from "@/components/KitQr";
import { Screen } from "@/components/Screen";
import { useLot } from "@/hooks/use-lot";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

const KEEP_AWAKE_TAG = "seed-fan-kit-qr";

function displayError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function approvedVersion(variant: Variant) {
  if (variant.approved_version_id === null) return null;
  return variant.versions.find((version) => version.id === variant.approved_version_id) ?? null;
}

function copyableKitUrl(kitUrl: string): string {
  const parsedUrl = new URL(kitUrl);
  parsedUrl.searchParams.delete("e");
  return parsedUrl.toString();
}

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Înapoi la lot"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Înapoi</Text>
    </Pressable>
  );
}

export default function ArtistFanKitScreen() {
  const { songId: songIdParam, variantId: variantIdParam } = useLocalSearchParams<{
    songId: string;
    variantId: string;
  }>();
  const songId = Number(songIdParam);
  const variantId = Number(variantIdParam);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const hasAccess = useRequireAccess();
  const { lot, error, isLoading, refetch } = useLot(songId);
  const [isCopied, setIsCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const accessRedirected = useRef(false);
  const copiedTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  useEffect(() => {
    if (isAccessError(error)) redirectForAccess();
  }, [error, redirectForAccess]);

  useEffect(
    () => () => {
      if (copiedTimeout.current !== null) clearTimeout(copiedTimeout.current);
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
      return () => {
        void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
      };
    }, []),
  );

  const handleCopy = useCallback(async (link: string) => {
    setCopyError(null);
    try {
      await Clipboard.setStringAsync(link);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      setIsCopied(true);
      AccessibilityInfo.announceForAccessibility("Link copiat");
      if (copiedTimeout.current !== null) clearTimeout(copiedTimeout.current);
      copiedTimeout.current = setTimeout(() => setIsCopied(false), 2_000);
    } catch {
      setCopyError("Nu am putut copia linkul. Selectează linkul de mai sus.");
    }
  }, []);

  const variant = lot?.variants.find((candidate) => candidate.id === variantId) ?? null;
  const fragment = variant
    ? lot?.fragments.find((candidate) => candidate.id === variant.fragment_id) ?? null
    : null;
  const version = variant ? approvedVersion(variant) : null;
  const kitDetails = variant?.kit && fragment && version
    ? {
        kit: variant.kit,
        fragment,
        version,
        link: copyableKitUrl(variant.kit.url),
      }
    : null;
  const qrSize = Math.min(280, Math.max(220, width - 88));

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <BackControl onPress={() => router.back()} />
        <Text style={styles.title}>Kitul de fan</Text>

        {isLoading && !lot ? (
          <View style={styles.stateBlock}>
            <Text accessibilityRole="progressbar" style={styles.stateText}>
              Se încarcă lotul…
            </Text>
          </View>
        ) : error && !lot ? (
          <View style={styles.stateBlock}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {displayError(error)}
            </Text>
            <Button label="Reîncearcă" color="neutral" onPress={() => void refetch()} />
          </View>
        ) : !hasAccess ? null : !kitDetails ? (
          <View style={styles.stateBlock}>
            <Text style={styles.stateText}>Aprobă o versiune ca să apară kitul de fan.</Text>
            <Button label="Înapoi la lot" color="neutral" onPress={() => router.back()} />
          </View>
        ) : (
          <View style={styles.kitContent}>
            <View style={styles.promptBlock}>
              <Text style={styles.promptLabel}>Prompt pentru fani:</Text>
              <Text style={styles.promptText}>«{kitDetails.fragment.fan_prompt}»</Text>
            </View>

            <KitQr size={qrSize} value={kitDetails.kit.url} />

            <Text style={styles.scanHint}>
              Scanează codul cu aplicația Seed. Nu ai nevoie de cont.
            </Text>

            <View style={styles.linkBlock}>
              <Text accessibilityLabel="Link HTTPS pentru kitul de fan" selectable style={styles.linkText}>
                {kitDetails.link}
              </Text>
              <Button
                color="lime"
                label={isCopied ? "Link copiat" : "Copiază linkul"}
                onPress={() => void handleCopy(kitDetails.link)}
                variant="filled"
              />
              {copyError ? (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {copyError}
                </Text>
              ) : null}
            </View>

            <Button
              color="pink"
              label="Deschide kitul pe acest telefon"
              onPress={() =>
                router.push({
                  pathname: "/fan/kit/[token]",
                  params: { token: kitDetails.kit.token, entry: "buton" },
                })
              }
            />

            <Text style={styles.approvedVersion}>v{kitDetails.version.number} e aprobată</Text>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  scrollContent: {
    flexGrow: 1,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  backControl: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    minWidth: 84,
    paddingHorizontal: 8,
  },
  backArrow: {
    color: theme.colors.text,
    fontSize: 30,
  },
  backLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
  },
  kitContent: {
    alignItems: "stretch",
    gap: theme.spacing.md,
  },
  promptBlock: {
    gap: theme.spacing.xs,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.pink,
    paddingLeft: theme.spacing.md,
  },
  promptLabel: {
    color: theme.colors.pink,
    fontSize: 15,
    fontWeight: "700",
  },
  promptText: {
    color: theme.colors.pink,
    fontSize: 18,
    fontWeight: "600",
  },
  scanHint: {
    alignSelf: "center",
    color: theme.colors.muted,
    fontSize: 15,
    textAlign: "center",
  },
  linkBlock: {
    gap: theme.spacing.sm,
  },
  linkText: {
    alignSelf: "stretch",
    color: theme.colors.pink,
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
    fontSize: 14,
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  approvedVersion: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  stateBlock: {
    flex: 1,
    minHeight: 220,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
  },
  stateText: {
    color: theme.colors.muted,
    fontSize: 16,
    textAlign: "center",
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 14,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
