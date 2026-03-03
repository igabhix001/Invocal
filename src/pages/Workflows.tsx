import DashboardLayout from "@/components/DashboardLayout";

const Workflows = () => (
  <DashboardLayout title="Workflows" subtitle="Automate multi-step processes">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Workflows</h2>
        <p className="text-muted-foreground">Build and manage automation workflows.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Workflows;
