import DashboardLayout from "@/components/DashboardLayout";

const CallHistory = () => (
  <DashboardLayout title="Call History" subtitle="Browse all past calls">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Call History</h2>
        <p className="text-muted-foreground">Search, filter, and review past calls.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default CallHistory;
