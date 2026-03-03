import DashboardLayout from "@/components/DashboardLayout";

const Recordings = () => (
  <DashboardLayout title="Recordings" subtitle="Listen to call recordings">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Recordings</h2>
        <p className="text-muted-foreground">Browse and playback call recordings.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Recordings;
