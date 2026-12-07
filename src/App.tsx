import { Suspense, lazy } from "react";
import { LoadingSplash } from "@/components/LoadingSplash";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { SubAccountProvider, useSubAccount } from "@/hooks/useSubAccount";
import { useAdmin } from "@/hooks/useAdmin";
import { BrandingProvider } from "@/hooks/useBranding";
import { AdminRoute } from "@/components/AdminRoute";
import { AgencyRoute } from "@/components/AgencyRoute";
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
const AcceptInvite = lazy(() => import("./pages/AcceptInvite"));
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
const ChatbotAgent = lazy(() => import("./pages/ChatbotAgent"));
const OrganizationSettings = lazy(() => import("./pages/OrganizationSettings"));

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


const TenantSuspendedScreen = ({ reason, onSignOut }: { reason: string; onSignOut: () => void }) => (
  <div className="min-h-screen flex items-center justify-center bg-background p-6">
    <div className="max-w-md w-full rounded-xl border border-destructive/40 bg-card p-6 text-center space-y-4 shadow-lg">
      <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive font-bold text-lg">!</div>
      <h1 className="text-xl font-bold font-display">Account Suspended</h1>
      <p className="text-sm text-muted-foreground">{reason}</p>
      <button
        onClick={onSignOut}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Sign Out
      </button>
    </div>
  </div>
);

const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const ProtectedShell = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const { agency, activeSubAccountId, isTenantSuspended, tenantSuspensionReason, loading: subLoading } = useSubAccount();

  if (authLoading || adminLoading || subLoading) return <PageFallback />;
  if (!user) return <Navigate to="/auth" replace />;

  // 1. Super Admins should strictly land on and stay in /admin
  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  // 2. Block suspended / soft-deleted agency or operator accounts
  if (isTenantSuspended) {
    return (
      <TenantSuspendedScreen
        reason={tenantSuspensionReason || "Your account access has been suspended. Please contact your administrator."}
        onSignOut={signOut}
      />
    );
  }

  // 3. Agency Owners with no active sub-account context must go to /agency dashboard
  const isAgencyOwner = !!agency && agency.owner_user_id === user.id;
  if (isAgencyOwner && !activeSubAccountId) {
    return <Navigate to="/agency" replace />;
  }

  return (
    <DashboardShell>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
    </DashboardShell>
  );
};

const AgencyShell = () => {
  const { user, loading, signOut } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const { agency, isTenantSuspended, tenantSuspensionReason, loading: subLoading } = useSubAccount();

  if (loading || adminLoading || subLoading) return <PageFallback />;
  if (!user) return <Navigate to="/auth" replace />;

  if (!isAdmin && agency && isTenantSuspended) {
    return (
      <TenantSuspendedScreen
        reason={tenantSuspensionReason || "This agency has been suspended or deactivated."}
        onSignOut={signOut}
      />
    );
  }

  return (
    <DashboardShell context="agency">
      <AgencyRoute>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </AgencyRoute>
    </DashboardShell>
  );
};

const AdminShell = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <DashboardShell context="admin">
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
            <ErrorBoundary>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                <Route path="/auth" element={<AuthRoute><Auth /></AuthRoute>} />
                <Route path="/accept-invite" element={<AcceptInvite />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/ai-agents" element={<Navigate to="/retell" replace />} />
                <Route path="/book/:userId" element={<BookingPage />} />

                {/* All protected routes share a single DashboardShell */}
                <Route element={<ProtectedShell />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/campaigns" element={<Campaigns />} />
                  <Route path="/campaigns/:id" element={<CampaignDetail />} />
                  <Route path="/call-history" element={<CallHistory />} />
                  <Route path="/call-queue" element={<CallQueue />} />
                  <Route path="/active-calls" element={<ActiveCalls />} />
                  <Route path="/voicemail-drops" element={<VoicemailDrops />} />
                  <Route path="/voicemail-inbox" element={<VoicemailInbox />} />
                  <Route path="/missed-calls" element={<MissedCalls />} />
                  <Route path="/warm-transfer" element={<WarmTransfer />} />
                  <Route path="/warm-leads" element={<WarmLeads />} />
                  <Route path="/ring-groups" element={<RingGroups />} />
                  <Route path="/agent-availability" element={<AgentAvailability />} />
                  <Route path="/leads/:id" element={<LeadDetail />} />
                  <Route path="/lists" element={<Lists />} />
                  <Route path="/tags" element={<Tags />} />
                  <Route path="/dnc-list" element={<DncList />} />
                  <Route path="/lead-scoring" element={<LeadScoring />} />
                  <Route path="/sms" element={<SmsTexting />} />
                  <Route path="/sms/sequences" element={<SmsSequences />} />
                  <Route path="/email-templates" element={<EmailTemplates />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/follow-ups" element={<FollowUps />} />
                  <Route path="/retell" element={<RetellDashboard />} />
                  <Route path="/chatbot-agent" element={<ChatbotAgent />} />
                  <Route path="/workflows" element={<Workflows />} />
                  <Route path="/triggers" element={<Triggers />} />
                  <Route path="/training" element={<Training />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/leaderboard" element={<Leaderboard />} />
                  <Route path="/conversions" element={<ConversionTracking />} />
                  <Route path="/conversation-intelligence" element={<ConversationIntelligence />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/organization-settings" element={<OrganizationSettings />} />
                </Route>

                {/* Agency routes share a single DashboardShell with agency guard */}
                <Route element={<AgencyShell />}>
                  <Route path="/agency" element={<AgencyDashboard />} />
                  <Route path="/agency/accounts" element={<SubAccountsList />} />
                  <Route path="/agency/accounts/:id" element={<SubAccountDetail />} />
                </Route>

                {/* Admin routes share a single DashboardShell with admin guard */}
                <Route element={<AdminShell />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/scripts" element={<ScriptManager />} />
                  <Route path="/admin/team" element={<TeamMembers />} />
                  <Route path="/admin/roles" element={<RolesPermissions />} />
                  <Route path="/admin/integrations" element={<Integrations />} />
                  <Route path="/admin/billing" element={<Billing />} />
                  <Route path="/admin/audit-log" element={<AuditLog />} />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </ErrorBoundary>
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
