import { useCallback } from "react";
import { useNavigation, useRouter } from "expo-router";

export function useReturnToInvitation(token: string) {
  const navigation = useNavigation();
  const router = useRouter();

  return useCallback(() => {
    if (!navigation.isFocused()) return;
    const stack = navigation.getState();
    const previous = stack?.routes[stack.index - 1];
    // Keep the original entry source, scroll position and player on the mounted invitation.
    if (previous?.name === "fan/kit/[token]" && previous.params &&
        "token" in previous.params && previous.params.token === token) {
      navigation.goBack();
      return;
    }

    // Refilming from a saved clip can start without an invitation in the stack.
    router.replace({ pathname: "/fan/kit/[token]", params: { token } });
  }, [navigation, router, token]);
}
