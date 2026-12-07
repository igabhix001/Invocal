import { useState, useEffect, createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSessionTimeout } from "@/hooks/useSessionTimeout";
import type { User, Session } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useSessionTimeout(false);

  useEffect(() => {
    const redeemPendingInvitations = async (userEmail: string, userId: string) => {
      try {
        // Legacy plaintext invitations only — cryptographic token_hash invites
        // must be explicitly redeemed via /accept-invite + redeem_secure_invitation RPC.
        const { data: invites } = await supabase
          .from("team_invitations")
          .select("*")
          .eq("email", userEmail.toLowerCase())
          .is("token_hash", null);

        if (invites && invites.length > 0) {
          for (const invite of invites) {
            if (invite.token_hash) continue;
            if (invite.sub_account_id) {
              await supabase.from("sub_account_members").upsert(
                {
                  sub_account_id: invite.sub_account_id,
                  user_id: userId,
                  role: invite.role || "user",
                },
                { onConflict: "sub_account_id,user_id", ignoreDuplicates: true }
              );
            }
            // Clean up legacy invitation only after redemption
            await supabase.from("team_invitations").delete().eq("id", invite.id);
          }
        }
      } catch (e) {
        console.error("Failed to redeem pending invitations:", e);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
        if (session?.user?.email && session.user.id) {
          redeemPendingInvitations(session.user.email, session.user.id);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      if (session?.user?.email && session.user.id) {
        redeemPendingInvitations(session.user.email, session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
