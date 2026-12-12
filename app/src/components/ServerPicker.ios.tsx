import { Host } from "@expo/ui";
import { Picker, Text } from "@expo/ui/swift-ui";
import { disabled, frame, pickerStyle, tag } from "@expo/ui/swift-ui/modifiers";

import { SERVERS, type ServerId } from "@/config";
import { theme } from "@/theme";

import type { ServerPickerProps } from "./ServerPicker";

export function ServerPicker({ selection, inactive, onSelect }: ServerPickerProps) {
  return (
    <Host colorScheme="dark" seedColor={theme.colors.artist} matchContents={{ vertical: true }}>
      <Picker<ServerId>
        label="Server"
        selection={selection}
        onSelectionChange={onSelect}
        modifiers={[pickerStyle("segmented"), frame({ minHeight: 44 }), disabled(inactive)]}
      >
        {SERVERS.map(({ id, label }) => (
          <Text key={id} modifiers={[tag(id)]}>{label}</Text>
        ))}
      </Picker>
    </Host>
  );
}
