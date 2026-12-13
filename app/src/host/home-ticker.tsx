import { useEffect, useState } from "react";
import { useIsFocused } from "expo-router";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { festival } from "@/host/brand";
import { posterColors, posterText } from "@/host/home-art";

const tile = `${festival.ticker}   ▼   `;

export function HomeTicker({ reduceMotion }: { reduceMotion: boolean }) {
  const focused = useIsFocused();
  const [offset] = useState(() => new Animated.Value(0));
  const [bandWidth, setBandWidth] = useState(0);
  const [tileWidth, setTileWidth] = useState(0);
  const moving = focused && !reduceMotion && bandWidth > 0 && tileWidth > 0;

  useEffect(() => {
    offset.setValue(0);
    if (!moving) return;

    const loop = Animated.loop(Animated.timing(offset, {
      toValue: -tileWidth,
      duration: tileWidth * 24,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    }));
    loop.start();
    return () => loop.stop();
  }, [moving, offset, tileWidth]);

  const copies = moving ? Math.ceil(bandWidth / tileWidth) + 1 : 0;

  return (
    <View
      accessible
      accessibilityLabel={festival.ticker.replaceAll("  ▼  ", ". ") + "."}
      onLayout={({ nativeEvent }) => setBandWidth(nativeEvent.layout.width)}
      style={styles.band}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          adjustsFontSizeToFit={reduceMotion}
          minimumFontScale={0.65}
          style={[styles.text, styles.static, moving && styles.invisible]}
        >
          {festival.ticker}
        </Text>
        {!reduceMotion && (
          <View pointerEvents="none" style={styles.measure}>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              onLayout={({ nativeEvent }) => setTileWidth(Math.ceil(nativeEvent.layout.width))}
              style={styles.text}
            >
              {tile}
            </Text>
          </View>
        )}
        {moving && (
          <Animated.View style={[styles.track, {
            width: tileWidth * copies,
            transform: [{ translateX: offset }],
          }]}>
            {Array.from({ length: copies }, (_, index) => (
              <Text key={index} numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.text, { width: tileWidth }]}>
                {tile}
              </Text>
            ))}
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: posterColors.ink, paddingVertical: 9, overflow: "hidden" },
  text: { ...posterText.label, letterSpacing: 1.15 },
  static: { textAlign: "center", paddingHorizontal: 6 },
  invisible: { opacity: 0 },
  measure: { position: "absolute", left: 0, top: 0, width: 2048, flexDirection: "row", opacity: 0 },
  track: { position: "absolute", top: 0, bottom: 0, flexDirection: "row", alignItems: "center" },
});
