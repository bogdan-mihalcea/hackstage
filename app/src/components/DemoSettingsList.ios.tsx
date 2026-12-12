import { Host } from "@expo/ui";
import { Button, HStack, Image, List, Section, Spacer, Text, Toggle } from "@expo/ui/swift-ui";
import {
  accessibilityHidden,
  disabled,
  font,
  foregroundStyle,
  listRowBackground,
  listRowSeparatorTint,
  listStyle,
  scrollContentBackground,
  toggleStyle,
} from "@expo/ui/swift-ui/modifiers";

import { theme } from "@/theme";

import type { DemoSettingsListProps } from "./DemoSettingsList";

const row = [listRowBackground(theme.colors.surface), listRowSeparatorTint(theme.colors.border)];
const muted = foregroundStyle(theme.colors.muted);

function NavigationRow({
  label,
  inactive,
  onPress,
}: {
  label: string;
  inactive: boolean;
  onPress: () => void;
}) {
  return (
    <Button onPress={onPress} modifiers={[...row, disabled(inactive)]}>
      <HStack>
        <Text modifiers={[foregroundStyle(theme.colors.text)]}>{label}</Text>
        <Spacer minLength={8} />
        <Image
          systemName="chevron.right"
          modifiers={[font({ textStyle: "footnote", weight: "semibold" }), muted, accessibilityHidden()]}
        />
      </HStack>
    </Button>
  );
}

export function DemoSettingsList({
  connectionStatus,
  connectionError,
  source,
  switchingSource,
  resetting,
  onRetry,
  onOpenAccess,
  onToggleSource,
  onConfirmReset,
  onOpenArtist,
}: DemoSettingsListProps) {
  return (
    <Host colorScheme="dark" seedColor={theme.colors.artist} style={{ flex: 1 }}>
      <List modifiers={[listStyle("insetGrouped"), scrollContentBackground("hidden")]}>
        <Section title="Conexiune">
          <Text modifiers={[...row, connectionError ? foregroundStyle(theme.colors.danger) : muted]}>
            {connectionStatus}
          </Text>
          {connectionError && (
            <Button
              label="Încearcă din nou"
              onPress={onRetry}
              modifiers={[...row, disabled(resetting)]}
            />
          )}
          <NavigationRow label="Server și acces" inactive={resetting} onPress={onOpenAccess} />
        </Section>

        <Section title="Demo">
          {source !== null && (
            <Toggle
              label="Folosește datele de probă"
              isOn={source === "fixtures"}
              onIsOnChange={onToggleSource}
              modifiers={[...row, toggleStyle("switch"), disabled(resetting || switchingSource)]}
            />
          )}
          <Button
            label={resetting ? "Resetez demo-ul…" : "Resetează demo-ul"}
            role="destructive"
            onPress={onConfirmReset}
            modifiers={[...row, disabled(resetting || switchingSource)]}
          />
        </Section>

        <Section
          title="Artist"
          footer={(
            <Text modifiers={[font({ textStyle: "footnote" }), muted]}>
              Partea artistului se folosește din studioul web.
            </Text>
          )}
        >
          <NavigationRow
            label="Ecranele artistului (rezervă)"
            inactive={resetting}
            onPress={onOpenArtist}
          />
        </Section>
      </List>
    </Host>
  );
}
