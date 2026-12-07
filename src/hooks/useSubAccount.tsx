import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type Agency = {
  id: string;
  name: string;
  logo_url: string | null;
  favicon_url?: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
  support_email?: string | null;
  subdomain?: string | null;
  custom_domain?: string | null;
  status?: string;
  deleted_at?: string | null;
  retell_api_key_encrypted?: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  stripe_subscription_status?: string | null;
  owner_user_id: string;
};

export type SubAccount = {
  id: string;
  agency_id: string;
  name: string;
  status: string;
  deleted_at?: string | null;
  settings: Record<string, any>;
  created_at: string;
};

type SubAccountContextType = {
  agency: Agency | null;
  subAccounts: SubAccount[];
  activeSubAccountId: string | null;
  activeSubAccount: SubAccount | null;
  setActiveSubAccountId: (id: string | null) => void;
  isAgencyOwner: boolean;
  isTenantSuspended: boolean;
  tenantSuspensionReason: string | null;
  loading: boolean;
  refreshSubAccounts: () => Promise<void>;
  createSubAccount: (name: string) => Promise<SubAccount | null>;
  createAgency: (name: string) => Promise<Agency | null>;
};

const SubAccountContext = createContext<SubAccountContextType>({
  agency: null,
  subAccounts: [],
  activeSubAccountId: null,
  activeSubAccount: null,
  setActiveSubAccountId: () => {},
  isAgencyOwner: false,
  isTenantSuspended: false,
  tenantSuspensionReason: null,
  loading: true,
  refreshSubAccounts: async () => {},
  createSubAccount: async () => null,
  createAgency: async () => null,
});

export const useSubAccount = () => useContext(SubAccountContext);

export const SubAccountProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [agency, setAgency] = useState<Agency | null>(null);
  const [subAccounts, setSubAccounts] = useState<SubAccount[]>([]);
  const [activeSubAccountId, setActiveSubAccountIdState] = useState<string | null>(
    () => localStorage.getItem("activeSubAccountId")
  );
  const [loading, setLoading] = useState(true);

  const setActiveSubAccountId = useCallback((id: string | null) => {
    setActiveSubAccountIdState(id);
    if (id) localStorage.setItem("activeSubAccountId", id);
    else localStorage.removeItem("activeSubAccountId");
  }, []);

  const isAgencyOwner = !!agency && !!user && agency.owner_user_id === user.id;

  const refreshSubAccounts = useCallback(async () => {
    if (!user) {
      setAgency(null);
      setSubAccounts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data: agencyData } = await supabase
        .from("agencies")
        .select("*")
        .eq("owner_user_id", user.id)
        .maybeSingle();

      if (agencyData) {
        setAgency(agencyData as Agency);
        const { data: subs } = await supabase
          .from("sub_accounts")
          .select("*")
          .eq("agency_id", agencyData.id)
          .neq("status", "soft_deleted")
          .order("created_at");

        const loadedSubs = (subs || []) as SubAccount[];
        setSubAccounts(loadedSubs);

        const storedId = localStorage.getItem("activeSubAccountId");
        const isValidStored = storedId && loadedSubs.some((s) => s.id === storedId);
        if (storedId && !isValidStored) {
          setActiveSubAccountId(loadedSubs[0]?.id || null);
        } else if (!storedId && loadedSubs.length > 0) {
          setActiveSubAccountId(loadedSubs[0].id);
        }
      } else {
        const { data: memberships } = await supabase
          .from("sub_account_members")
          .select("sub_account_id")
          .eq("user_id", user.id);

        if (memberships && memberships.length > 0) {
          const subIds = memberships.map((m) => m.sub_account_id);
          const { data: subs } = await supabase
            .from("sub_accounts")
            .select("*")
            .in("id", subIds)
            .order("created_at");

          const loadedSubs = (subs || []) as SubAccount[];
          setSubAccounts(loadedSubs);

          const activeSubs = loadedSubs.filter((s) => s.status === "active" && !s.deleted_at);
          const storedId = localStorage.getItem("activeSubAccountId");
          const isValidStored = storedId && activeSubs.some((s) => s.id === storedId);

          if (storedId && !isValidStored) {
            setActiveSubAccountId(activeSubs[0]?.id || loadedSubs[0]?.id || null);
          } else if (!storedId && loadedSubs.length > 0) {
            setActiveSubAccountId(activeSubs[0]?.id || loadedSubs[0].id);
          }

          if (loadedSubs.length > 0) {
            const { data: ag } = await supabase
              .from("agencies")
              .select("*")
              .eq("id", loadedSubs[0].agency_id)
              .maybeSingle();
            setAgency((ag as Agency | null) || null);
          }
        } else {
          setAgency(null);
          setSubAccounts([]);
          setActiveSubAccountId(null);
        }
      }
    } catch (err) {
      console.error("Failed to load sub-accounts", err);
    } finally {
      setLoading(false);
    }
  }, [user, setActiveSubAccountId]);

  useEffect(() => {
    refreshSubAccounts();
  }, [refreshSubAccounts]);

  const activeSubAccount = subAccounts.find((s) => s.id === activeSubAccountId) || null;

  // Suspension / soft-delete detection (locks logins/routes for suspended agencies & operators)
  let isTenantSuspended = false;
  let tenantSuspensionReason: string | null = null;

  if (agency && (agency.status === "suspended" || agency.status === "soft_deleted" || !!agency.deleted_at)) {
    isTenantSuspended = true;
    tenantSuspensionReason =
      agency.status === "soft_deleted" || agency.deleted_at
        ? `The agency "${agency.name}" has been deactivated and scheduled for deletion.`
        : `The agency "${agency.name}" has been suspended by the platform administrator.`;
  } else if (!isAgencyOwner && subAccounts.length > 0) {
    const hasAnyActiveSub = subAccounts.some((s) => s.status === "active" && !s.deleted_at);
    if (!hasAnyActiveSub) {
      isTenantSuspended = true;
      tenantSuspensionReason = "Your sub-account workspace has been suspended or deactivated by your agency administrator.";
    }
  }

  const createAgency = useCallback(
    async (name: string) => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("agencies")
        .insert({ name, owner_user_id: user.id })
        .select()
        .single();
      if (error) return null;
      const ag = data as Agency;
      setAgency(ag);
      return ag;
    },
    [user]
  );

  const createSubAccount = useCallback(
    async (name: string) => {
      if (!agency || !user) return null;
      const { data, error } = await supabase
        .from("sub_accounts")
        .insert({ name, agency_id: agency.id })
        .select()
        .single();
      if (error) return null;
      const sa = data as SubAccount;
      await supabase.from("sub_account_members").upsert(
        { sub_account_id: sa.id, user_id: user.id, role: "admin" },
        { onConflict: "sub_account_id,user_id", ignoreDuplicates: true }
      );
      setSubAccounts((prev) => [...prev, sa]);
      if (!activeSubAccountId) setActiveSubAccountId(sa.id);
      return sa;
    },
    [agency, activeSubAccountId, user, setActiveSubAccountId]
  );

  return (
    <SubAccountContext.Provider
      value={{
        agency,
        subAccounts,
        activeSubAccountId,
        activeSubAccount,
        setActiveSubAccountId,
        isAgencyOwner,
        isTenantSuspended,
        tenantSuspensionReason,
        loading,
        refreshSubAccounts,
        createSubAccount,
        createAgency,
      }}
    >
      {children}
    </SubAccountContext.Provider>
  );
};
