import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { Variant } from "@/api/types";
import { Button } from "@/components/Button";
import { KitQr } from "@/components/KitQr";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { useLot } from "@/hooks/use-lot";
import { useRequireAccess } from "@/hooks/use-require-access";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

const KEEP_AWAKE_TAG = "seed-fan-kit-qr";

function displayError(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return "Ceva nu a mers. Încearcă din nou.";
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
      haptics.tap();
      setIsCopied(true);
      AccessibilityInfo.announceForAccessibility("Am copiat linkul invitației.");
      if (copiedTimeout.current !== null) clearTimeout(copiedTimeout.current);
      copiedTimeout.current = setTimeout(() => setIsCopied(false), 2_000);
    } catch {
      setCopyError("Nu am putut copia linkul. Ține apăsat pe el și alege „Copiați”.");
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
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        {isLoading && !lot ? (
          <StateView kind="loading" label="Încarc kitul…" />
        ) : error && !lot ? (
          <StateView
            kind="error"
            message={displayError(error)}
            onRetry={() => void refetch()}
            retryAccessibilityLabel="Încearcă din nou încărcarea kitului."
          />
        ) : !hasAccess ? null : !kitDetails ? (
          <View style={styles.stateBlock}>
            <StateView
              kind="empty"
              message={variant && version && variant.kit === null
                ? "Kitul nu e încă disponibil. Redeschide clipul."
                : "Aprobă o versiune ca să primești kitul de fan."}
            />
            <Button label="Înapoi la clip" color="neutral" onPress={() => router.back()} />
          </View>
        ) : (
          <View style={styles.kitContent}>
            <View style={styles.promptBlock}>
              <Text style={styles.promptLabel}>Invitația pentru fani</Text>
              <Text style={styles.promptText}>„{kitDetails.fragment.fan_prompt}”</Text>
            </View>

            <KitQr
              accessibilityLabel={`Cod QR pentru invitația fanilor la piesa „${lot?.song.title ?? ""}”.`}
              size={qrSize}
              value={kitDetails.kit.url}
            />

            <Text style={styles.scanHint}>
              Scanează codul în Seed.{"\n"}Nu ai nevoie de cont.
            </Text>

            <View style={styles.linkBlock}>
              <Text accessibilityLabel="Linkul invitației pentru fani." selectable style={styles.linkText}>
                {kitDetails.link}
              </Text>
              <Button
                accessibilityLabel="Copiază linkul invitației pentru fani."
                color="artist"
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
              accessibilityLabel="Deschide invitația pe acest telefon, fără scanare."
              color="fan"
              label="Deschide kitul aici"
              onPress={() =>
                router.push({
                  pathname: "/fan/kit/[token]",
                  params: { token: kitDetails.kit.token, entry: "buton" },
                })
              }
            />

            <Text accessibilityLabel={`Ai aprobat versiunea ${kitDetails.version.number}.`} style={styles.approvedVersion}>
              v{kitDetails.version.number} · Aprobată
            </Text>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  scrollContent: {
    flexGrow: 1,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  kitContent: {
    alignItems: "stretch",
    gap: theme.spacing.md,
  },
  promptBlock: {
    gap: theme.spacing.xs,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.fanText,
    paddingLeft: theme.spacing.md,
  },
  promptLabel: {
    ...theme.type.overline,
    color: theme.colors.fanText,
  },
  promptText: {
    ...theme.type.heading,
    color: theme.colors.fanText,
  },
  scanHint: {
    alignSelf: "center",
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    textAlign: "center",
  },
  linkBlock: {
    gap: theme.spacing.sm,
  },
  linkText: {
    alignSelf: "stretch",
    color: theme.colors.fanText,
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
    fontSize: 14,
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  approvedVersion: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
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
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    textAlign: "center",
  },
});
