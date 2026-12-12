import { useRef, useState } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";

import { theme } from "@/theme";

export interface ClipSeekBarProps {
  accentColor: string;
  duration: number;
  position: number;
  onScrub: (position: number | null) => void;
  onSeek: (position: number) => void;
}

const seekLabel = "Poziția redării";

function seekValue(position: number, duration: number) {
  return `${Math.floor(position)} din ${Math.floor(duration)} secunde`;
}

export function ClipSeekBar({ accentColor, duration, position, onScrub, onSeek }: ClipSeekBarProps) {
  const [width, setWidth] = useState(0);
  const left = useRef(0);
  const seekAtTouch = ({ nativeEvent: { pageX } }: GestureResponderEvent) =>
    (Math.max(0, Math.min(pageX - left.current, width)) / width) * duration;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={seekLabel}
      accessibilityState={{ disabled: !duration }}
      accessibilityValue={{ text: seekValue(position, duration) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName === "increment") onSeek(position + 1);
        if (actionName === "decrement") onSeek(position - 1);
      }}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => duration > 0 && width > 0}
      onResponderGrant={(event) => {
        const { locationX, pageX } = event.nativeEvent;
        left.current = pageX - locationX;
        onScrub(seekAtTouch(event));
      }}
      onResponderMove={(event) => onScrub(seekAtTouch(event))}
      onResponderRelease={(event) => {
        onSeek(seekAtTouch(event));
        onScrub(null);
      }}
      onResponderTerminate={() => onScrub(null)}
      style={styles.target}
    >
      <View pointerEvents="none" style={styles.track}>
        <View style={{ height: "100%", width: `${duration ? (position / duration) * 100 : 0}%`, backgroundColor: accentColor }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  target: { flex: 1, minWidth: 44, height: 44, justifyContent: "center" },
  track: {
    height: 3,
    overflow: "hidden",
    borderRadius: theme.radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
});
