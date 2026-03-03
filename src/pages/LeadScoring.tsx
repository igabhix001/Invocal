import DashboardLayout from "@/components/DashboardLayout";

const LeadScoring = () => (
  <DashboardLayout title="Lead Scoring" subtitle="AI-powered lead prioritization">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Lead Scoring</h2>
        <p className="text-muted-foreground">Configure scoring rules and view lead rankings.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default LeadScoring;
