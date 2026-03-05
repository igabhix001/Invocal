import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Subscribe to realtime changes on active_calls and calls tables.
 * Automatically invalidates relevant queries when data changes.
 */
export const useRealtimeCalls = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel("realtime-calls-dashboard")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "active_calls" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["dashboard-active-calls"] });
          queryClient.invalidateQueries({ queryKey: ["active-calls"] });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "calls" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["dashboard-calls"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-recent-calls"] });
          queryClient.invalidateQueries({ queryKey: ["call-history"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);
};
