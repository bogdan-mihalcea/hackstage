import { Text, type TextProps } from "react-native";

import type { LyricLine } from "@/api/types";
import { currentLyricWordIndex } from "@/fan/lyrics";
import { filmingColors } from "@/fan/filming-ui";

interface LyricWordsProps extends Pick<TextProps, "adjustsFontSizeToFit" | "minimumFontScale" | "numberOfLines" | "style"> {
  line: LyricLine | null;
  positionSeconds: number;
}

export function LyricWords({ line, positionSeconds, ...textProps }: LyricWordsProps) {
  const activeWord = line ? currentLyricWordIndex(line, positionSeconds) : -1;
  // Captured words are at odd indices, with the original spacing between them.
  const tokens = activeWord >= 0 ? line?.text.split(/(\S+)/) : undefined;
  // The timings map onto the text only when both hold the same number of words;
  // otherwise show the plain line rather than highlight the wrong word.
  const parts = tokens && (tokens.length - 1) / 2 === line?.words?.length ? tokens : undefined;

  return (
    <Text {...textProps} accessibilityLabel={line?.text}>
      {parts
        ? parts.map((part, index) => index % 2 === 0 ? part : (
          <Text key={index} style={index === 2 * activeWord + 1 ? { color: filmingColors.accent } : undefined}>
            {part}
          </Text>
        ))
        : line?.text}
    </Text>
  );
}
