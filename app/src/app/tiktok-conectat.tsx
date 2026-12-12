import { useEffect } from "react";
import { useRouter } from "expo-router";

export default function TikTokConnectedRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  return null;
}
