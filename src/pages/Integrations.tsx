import DashboardLayout from "@/components/DashboardLayout";

const Integrations = () => (
  <DashboardLayout title="Integrations" subtitle="Connect third-party services">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Integrations</h2>
        <p className="text-muted-foreground">Connect CRMs, calendars, and other tools.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Integrations;
