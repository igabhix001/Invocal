import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Plays a sound alert when a new inbound call is detected in active_calls.
 * Respects notification_preferences.push_inbound_call setting.
 */
export const useInboundSoundAlert = () => {
  const { user } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prefRef = useRef(true);

  // Load user preference
  useEffect(() => {
    if (!user) return;
    supabase
      .from("notification_preferences")
      .select("push_inbound_call")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) prefRef.current = (data as any).push_inbound_call;
      });
  }, [user]);

  useEffect(() => {
    if (!user) return;

    // Create audio element with a simple tone using Web Audio API fallback
    const createTone = () => {
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = 440;
        gain.gain.value = 0.3;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        // Play for 1 second
        setTimeout(() => {
          osc.stop();
          ctx.close();
        }, 1000);
      } catch {
        // Silent fallback
      }
    };

    const channel = supabase
      .channel("inbound-sound-alert")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "active_calls",
          filter: "direction=eq.inbound",
        },
        () => {
          if (prefRef.current) {
            createTone();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);
};
