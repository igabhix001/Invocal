import { Navigate } from "react-router-dom";
import { useSubAccount } from "@/hooks/useSubAccount";
import { useAdmin } from "@/hooks/useAdmin";

export const AgencyRoute = ({ children }: { children: React.ReactNode }) => {
  const { agency, subAccounts, isAgencyOwner, loading: subLoading } = useSubAccount();
  const { isAdmin, loading: adminLoading } = useAdmin();

  if (subLoading || adminLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Super Admins have their own platform shell (/admin)
  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  // Only actual agency owners or brand-new signups (no agency and no sub-account memberships) can access /agency
  const isNewUser = !agency && subAccounts.length === 0;

  if (!isAgencyOwner && !isNewUser) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
