import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const usePlatformAdmin = () => {
  const { user } = useAuth();
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsPlatformAdmin(false);
      setLoading(false);
      return;
    }

    const check = async () => {
      const { data, error } = await (supabase.rpc as any)("is_platform_admin");
      setIsPlatformAdmin(!!data && !error);
      setLoading(false);
    };

    check();
  }, [user]);

  return { isPlatformAdmin, loading };
};
