import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

export function useReduceMotion() {
  const initial = useReducedMotion();
  const [enabled, setEnabled] = useState(initial);

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      active = false;
      setEnabled(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => { if (active) setEnabled(value); })
      .catch(() => undefined);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return enabled;
}
