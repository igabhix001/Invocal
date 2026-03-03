import DashboardLayout from "@/components/DashboardLayout";

const Campaigns = () => (
  <DashboardLayout title="Campaigns" subtitle="Group leads and track campaign performance">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Campaigns</h2>
        <p className="text-muted-foreground">Create and manage calling campaigns.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Campaigns;
