import DashboardLayout from "@/components/DashboardLayout";

const Triggers = () => (
  <DashboardLayout title="Triggers" subtitle="Event-based automation rules">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Triggers</h2>
        <p className="text-muted-foreground">Set up automated triggers for actions.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Triggers;
