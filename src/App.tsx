import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { SubAccountProvider } from "@/hooks/useSubAccount";
import { AdminRoute } from "@/components/AdminRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import OfflineBanner from "@/components/OfflineBanner";
import GlobalListeners from "@/components/GlobalListeners"; // realtime + push + sound
import CommandPalette from "@/components/CommandPalette";
import OnboardingWizard from "@/components/OnboardingWizard";
import { ThemeProvider } from "next-themes";
import { toast } from "sonner";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Settings from "./pages/Settings";
import LeadDetail from "./pages/LeadDetail";
import Analytics from "./pages/Analytics";
import AdminDashboard from "./pages/AdminDashboard";
import ScriptManager from "./pages/ScriptManager";
import NotFound from "./pages/NotFound";
import Dashboard from "./pages/Dashboard";
import Campaigns from "./pages/Campaigns";
import CampaignDetail from "./pages/CampaignDetail";
import CallHistory from "./pages/CallHistory";
import VoicemailDrops from "./pages/VoicemailDrops";
import Lists from "./pages/Lists";
import Tags from "./pages/Tags";
import DncList from "./pages/DncList";
import LeadScoring from "./pages/LeadScoring";
import SmsTexting from "./pages/SmsTexting";
import EmailTemplates from "./pages/EmailTemplates";
import CalendarPage from "./pages/CalendarPage";
import FollowUps from "./pages/FollowUps";
import Workflows from "./pages/Workflows";
import Triggers from "./pages/Triggers";
import Training from "./pages/Training";
import Reports from "./pages/Reports";
import Leaderboard from "./pages/Leaderboard";
import ConversionTracking from "./pages/ConversionTracking";
import TeamMembers from "./pages/TeamMembers";
import RolesPermissions from "./pages/RolesPermissions";
import Integrations from "./pages/Integrations";
import Billing from "./pages/Billing";
import AuditLog from "./pages/AuditLog";
import RetellDashboard from "./pages/RetellDashboard";
import BookingPage from "./pages/BookingPage";
import AgencyDashboard from "./pages/AgencyDashboard";
import SubAccountsList from "./pages/SubAccountsList";
import SubAccountDetail from "./pages/SubAccountDetail";
import CallQueue from "./pages/CallQueue";
import ActiveCalls from "./pages/ActiveCalls";
import WarmTransfer from "./pages/WarmTransfer";
import WarmLeads from "./pages/WarmLeads";
import VoicemailInbox from "./pages/VoicemailInbox";
import MissedCalls from "./pages/MissedCalls";
import InboundCallAlert from "./components/InboundCallAlert";
import RingGroups from "./pages/RingGroups";
import AgentAvailability from "./pages/AgentAvailability";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
    },
    mutations: {
      onError: (error: any) => {
        toast.error(error?.message || "An error occurred. Please try again.");
      },
    },
  },
});

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const P = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);

const A = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute><AdminRoute>{children}</AdminRoute></ProtectedRoute>
);

const App = () => (
  <ErrorBoundary>
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SubAccountProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <OfflineBanner />
          <GlobalListeners />
          <InboundCallAlert />
          <BrowserRouter>
            <CommandPalette />
            <OnboardingWizard />
            <Routes>
              <Route path="/auth" element={<AuthRoute><Auth /></AuthRoute>} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              {/* Core Operations */}
              <Route path="/" element={<P><Index /></P>} />
              <Route path="/dashboard" element={<P><Dashboard /></P>} />
              <Route path="/campaigns" element={<P><Campaigns /></P>} />
              <Route path="/campaigns/:id" element={<P><CampaignDetail /></P>} />
              <Route path="/call-history" element={<P><CallHistory /></P>} />
              <Route path="/call-queue" element={<P><CallQueue /></P>} />
              <Route path="/active-calls" element={<P><ActiveCalls /></P>} />
              <Route path="/voicemail-drops" element={<P><VoicemailDrops /></P>} />
              <Route path="/voicemail-inbox" element={<P><VoicemailInbox /></P>} />
              <Route path="/missed-calls" element={<P><MissedCalls /></P>} />
              <Route path="/warm-transfer" element={<P><WarmTransfer /></P>} />
              <Route path="/warm-leads" element={<P><WarmLeads /></P>} />
              <Route path="/ring-groups" element={<P><RingGroups /></P>} />
              <Route path="/agent-availability" element={<P><AgentAvailability /></P>} />
              {/* Lead Management */}
              <Route path="/leads/:id" element={<P><LeadDetail /></P>} />
              <Route path="/lists" element={<P><Lists /></P>} />
              <Route path="/tags" element={<P><Tags /></P>} />
              <Route path="/dnc-list" element={<P><DncList /></P>} />
              <Route path="/lead-scoring" element={<P><LeadScoring /></P>} />
              {/* Communication & AI */}
              <Route path="/sms" element={<P><SmsTexting /></P>} />
              <Route path="/email-templates" element={<P><EmailTemplates /></P>} />
              <Route path="/calendar" element={<P><CalendarPage /></P>} />
              <Route path="/follow-ups" element={<P><FollowUps /></P>} />
              <Route path="/ai-agents" element={<Navigate to="/retell" replace />} />
              <Route path="/retell" element={<P><RetellDashboard /></P>} />
              <Route path="/workflows" element={<P><Workflows /></P>} />
              <Route path="/triggers" element={<P><Triggers /></P>} />
              <Route path="/training" element={<P><Training /></P>} />
              {/* Reporting */}
              <Route path="/analytics" element={<P><Analytics /></P>} />
              <Route path="/reports" element={<P><Reports /></P>} />
              <Route path="/leaderboard" element={<P><Leaderboard /></P>} />
              <Route path="/conversions" element={<P><ConversionTracking /></P>} />
              <Route path="/settings" element={<P><Settings /></P>} />
              {/* Administration — admin only */}
              <Route path="/admin" element={<A><AdminDashboard /></A>} />
              <Route path="/admin/scripts" element={<A><ScriptManager /></A>} />
              <Route path="/admin/team" element={<A><TeamMembers /></A>} />
              <Route path="/admin/roles" element={<A><RolesPermissions /></A>} />
              <Route path="/admin/integrations" element={<A><Integrations /></A>} />
              <Route path="/admin/billing" element={<A><Billing /></A>} />
              <Route path="/admin/audit-log" element={<A><AuditLog /></A>} />
              {/* Agency */}
              <Route path="/agency" element={<P><AgencyDashboard /></P>} />
              <Route path="/agency/accounts" element={<P><SubAccountsList /></P>} />
              <Route path="/agency/accounts/:id" element={<P><SubAccountDetail /></P>} />
              {/* Public booking page */}
              <Route path="/book/:userId" element={<BookingPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
        </SubAccountProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
  </ErrorBoundary>
);

export default App;
