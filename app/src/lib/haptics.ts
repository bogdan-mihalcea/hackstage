import * as ExpoHaptics from "expo-haptics";

export const haptics = {
  success() {
    void ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success).catch(() => undefined);
  },
  warning() {
    void ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning).catch(() => undefined);
  },
  error() {
    void ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Error).catch(() => undefined);
  },
  selection() {
    void ExpoHaptics.selectionAsync().catch(() => undefined);
  },
  tap() {
    void ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
};
