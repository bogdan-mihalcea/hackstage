import { useRef } from "react";
import { StyleSheet } from "react-native";
import { Host } from "@expo/ui";
import { Slider } from "@expo/ui/swift-ui";
import { accessibilityLabel, accessibilityValue, disabled, frame, tint } from "@expo/ui/swift-ui/modifiers";

import type { ClipSeekBarProps } from "./ClipSeekBar";

export function ClipSeekBar({ accentColor, duration, position, onScrub, onSeek }: ClipSeekBarProps) {
  const editing = useRef(false);
  const draft = useRef<number | null>(null);

  return (
    <Host colorScheme="dark" style={styles.host}>
      <Slider
        value={position}
        min={0}
        max={duration || 1}
        modifiers={[
          frame({ height: 44 }),
          tint(accentColor),
          disabled(!duration),
          accessibilityLabel("Poziția redării"),
          accessibilityValue(`${Math.floor(position)} din ${Math.floor(duration)} secunde`),
        ]}
        onEditingChanged={(isEditing) => {
          editing.current = isEditing;
          if (isEditing) {
            draft.current = null;
            onScrub(position);
          } else {
            if (draft.current !== null) onSeek(draft.current);
            onScrub(null);
          }
        }}
        onValueChange={(value) => {
          if (editing.current) {
            draft.current = value;
            onScrub(value);
          } else {
            // VoiceOver can adjust the slider without starting a drag.
            onSeek(value);
          }
        }}
      />
    </Host>
  );
}

const styles = StyleSheet.create({
  host: { flex: 1, minWidth: 44, height: 44 },
});
