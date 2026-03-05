import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

/**
 * Requests browser notification permission on login.
 */
export const usePushNotifications = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, [user]);
};
