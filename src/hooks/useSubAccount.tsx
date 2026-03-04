import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Agency = {
  id: string;
  name: string;
  logo_url: string | null;
  owner_user_id: string;
};

type SubAccount = {
  id: string;
  agency_id: string;
  name: string;
  status: string;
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
  const [activeSubAccountId, setActiveSubAccountId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isAgencyOwner = !!agency && agency.owner_user_id === user?.id;

  const refreshSubAccounts = useCallback(async () => {
    if (!user) return;
    try {
      // Check if user owns an agency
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
          .order("created_at");
        setSubAccounts((subs || []) as SubAccount[]);
        if (!activeSubAccountId && subs && subs.length > 0) {
          setActiveSubAccountId(subs[0].id);
        }
      } else {
        // Check if user is a member of any sub-account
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
          setSubAccounts((subs || []) as SubAccount[]);
          if (!activeSubAccountId && subs && subs.length > 0) {
            setActiveSubAccountId(subs[0].id);
          }
          // Get the agency
          if (subs && subs.length > 0) {
            const { data: ag } = await supabase
              .from("agencies")
              .select("*")
              .eq("id", subs[0].agency_id)
              .maybeSingle();
            setAgency(ag as Agency | null);
          }
        } else {
          setAgency(null);
          setSubAccounts([]);
        }
      }
    } catch (err) {
      console.error("Failed to load sub-accounts", err);
    } finally {
      setLoading(false);
    }
  }, [user, activeSubAccountId]);

  useEffect(() => {
    refreshSubAccounts();
  }, [user]);

  const activeSubAccount = subAccounts.find((s) => s.id === activeSubAccountId) || null;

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
      if (!agency) return null;
      const { data, error } = await supabase
        .from("sub_accounts")
        .insert({ name, agency_id: agency.id })
        .select()
        .single();
      if (error) return null;
      const sa = data as SubAccount;
      setSubAccounts((prev) => [...prev, sa]);
      if (!activeSubAccountId) setActiveSubAccountId(sa.id);
      return sa;
    },
    [agency, activeSubAccountId]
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
