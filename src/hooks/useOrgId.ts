import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Returns the current user's primary organization ID.
 * Uses the same logic as the DB function get_user_primary_org_id():
 * earliest joined, active membership.
 *
 * Every frontend insert into a tenant-owned table MUST use this org_id.
 */
export function useOrgId() {
  const { user, loading: authLoading } = useAuth();
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgRole, setOrgRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setOrgId(null);
      setOrgRole(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await supabase
          .from("organization_members")
          .select("org_id, role")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .order("joined_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (!cancelled) {
          if (error) {
            console.error("useOrgId: failed to fetch org membership", error);
            setOrgId(null);
            setOrgRole(null);
          } else {
            setOrgId(data?.org_id ?? null);
            setOrgRole(data?.role ?? null);
          }
        }
      } catch (e) {
        if (!cancelled) {
          console.error("useOrgId: unexpected error", e);
          setOrgId(null);
          setOrgRole(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  return { orgId, orgRole, loading: loading || authLoading };
}
