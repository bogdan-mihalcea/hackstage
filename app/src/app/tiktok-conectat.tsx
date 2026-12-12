import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function TikTokConnectedRedirect() {
  const router = useRouter();
  const { clip } = useLocalSearchParams<{ clip?: string }>();

  useEffect(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    const clipId = typeof clip === "string" && /^\d+$/.test(clip) ? Number(clip) : NaN;
    if (Number.isSafeInteger(clipId) && clipId > 0) {
      router.replace({ pathname: "/fan/clip/[id]/concurs", params: { id: String(clipId) } });
    } else {
      router.replace("/");
    }
  }, [clip, router]);

  return null;
}
