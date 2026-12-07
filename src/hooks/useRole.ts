import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type AppRole = "admin" | "moderator" | "user" | "super_admin" | "agency_owner" | "operator";

export const useRole = () => {
  const { user } = useAuth();
  const [role, setRole] = useState<AppRole>("user");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setRole("user");
      setLoading(false);
      return;
    }

    const fetchRole = async () => {
      try {
        const { data } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();

        setRole((data?.role as AppRole) || "user");
      } catch (e) {
        setRole("user");
      } finally {
        setLoading(false);
      }
    };

    fetchRole();
  }, [user]);

  const isSuperAdmin = role === "super_admin" || role === "admin";
  const isAgencyOwner = role === "agency_owner";
  const isOperator = role === "operator";

  return { role, isSuperAdmin, isAgencyOwner, isOperator, loading };
};
