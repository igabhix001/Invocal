import { Suspense, lazy } from "react";
import { LoadingSplash } from "@/components/LoadingSplash";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { SubAccountProvider } from "@/hooks/useSubAccount";
import { BrandingProvider } from "@/hooks/useBranding";
import { AdminRoute } from "@/components/AdminRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import OfflineBanner from "@/components/OfflineBanner";
import GlobalListeners from "@/components/GlobalListeners";
import InboundCallAlert from "@/components/InboundCallAlert";
import { ThemeProvider } from "next-themes";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";

// Lazy-loaded route pages for smaller initial bundle
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Settings = lazy(() => import("./pages/Settings"));
const LeadDetail = lazy(() => import("./pages/LeadDetail"));
const Analytics = lazy(() => import("./pages/Analytics"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const ScriptManager = lazy(() => import("./pages/ScriptManager"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Campaigns = lazy(() => import("./pages/Campaigns"));
const CampaignDetail = lazy(() => import("./pages/CampaignDetail"));
const CallHistory = lazy(() => import("./pages/CallHistory"));
const VoicemailDrops = lazy(() => import("./pages/VoicemailDrops"));
const Lists = lazy(() => import("./pages/Lists"));
const Tags = lazy(() => import("./pages/Tags"));
const DncList = lazy(() => import("./pages/DncList"));
const LeadScoring = lazy(() => import("./pages/LeadScoring"));
const SmsTexting = lazy(() => import("./pages/SmsTexting"));
const SmsSequences = lazy(() => import("./pages/SmsSequences"));
const EmailTemplates = lazy(() => import("./pages/EmailTemplates"));
const CalendarPage = lazy(() => import("./pages/CalendarPage"));
const FollowUps = lazy(() => import("./pages/FollowUps"));
const Workflows = lazy(() => import("./pages/Workflows"));
const Triggers = lazy(() => import("./pages/Triggers"));
const Training = lazy(() => import("./pages/Training"));
const Reports = lazy(() => import("./pages/Reports"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const ConversionTracking = lazy(() => import("./pages/ConversionTracking"));
const TeamMembers = lazy(() => import("./pages/TeamMembers"));
const RolesPermissions = lazy(() => import("./pages/RolesPermissions"));
const Integrations = lazy(() => import("./pages/Integrations"));
const Billing = lazy(() => import("./pages/Billing"));
const AuditLog = lazy(() => import("./pages/AuditLog"));
const RetellDashboard = lazy(() => import("./pages/RetellDashboard"));
const BookingPage = lazy(() => import("./pages/BookingPage"));
const AgencyDashboard = lazy(() => import("./pages/AgencyDashboard"));
const SubAccountsList = lazy(() => import("./pages/SubAccountsList"));
const SubAccountDetail = lazy(() => import("./pages/SubAccountDetail"));
const CallQueue = lazy(() => import("./pages/CallQueue"));
const ActiveCalls = lazy(() => import("./pages/ActiveCalls"));
const WarmTransfer = lazy(() => import("./pages/WarmTransfer"));
const WarmLeads = lazy(() => import("./pages/WarmLeads"));
const VoicemailInbox = lazy(() => import("./pages/VoicemailInbox"));
const MissedCalls = lazy(() => import("./pages/MissedCalls"));
const RingGroups = lazy(() => import("./pages/RingGroups"));
const AgentAvailability = lazy(() => import("./pages/AgentAvailability"));
const ConversationIntelligence = lazy(() => import("./pages/ConversationIntelligence"));

// Lazy-loaded non-critical global components
const CommandPalette = lazy(() => import("@/components/CommandPalette"));
const OnboardingWizard = lazy(() => import("@/components/OnboardingWizard"));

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

const PageFallback = () => <LoadingSplash />;

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const ProtectedShell = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <DashboardShell>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
    </DashboardShell>
  );
};

const AdminShell = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <DashboardShell>
      <AdminRoute>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </AdminRoute>
    </DashboardShell>
  );
};

const App = () => (
  <ErrorBoundary>
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SubAccountProvider>
        <BrandingProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <OfflineBanner />
          <GlobalListeners />
          <InboundCallAlert />
          <BrowserRouter>
            <Suspense fallback={null}>
              <CommandPalette />
              <OnboardingWizard />
            </Suspense>
            <Suspense fallback={<PageFallback />}>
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
                <Route path="/sms/sequences" element={<P><SmsSequences /></P>} />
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
                <Route path="/conversation-intelligence" element={<P><ConversationIntelligence /></P>} />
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
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
        </BrandingProvider>
        </SubAccountProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
  </ErrorBoundary>
);

export default App;
