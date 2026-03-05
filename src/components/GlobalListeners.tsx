import { useRealtimeCalls } from "@/hooks/useRealtimeCalls";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useInboundSoundAlert } from "@/hooks/useInboundSoundAlert";

/**
 * Activates all global realtime subscriptions and notification hooks.
 * Render this once inside AuthProvider.
 */
const GlobalListeners = () => {
  useRealtimeCalls();
  usePushNotifications();
  useInboundSoundAlert();
  return null;
};

export default GlobalListeners;
