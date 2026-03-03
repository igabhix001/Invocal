import DashboardLayout from "@/components/DashboardLayout";

const CallQueue = () => (
  <DashboardLayout title="Call Queue" subtitle="Leads queued for calling">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Call Queue</h2>
        <p className="text-muted-foreground">Manage your outbound call queue.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default CallQueue;
