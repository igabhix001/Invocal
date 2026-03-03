import DashboardLayout from "@/components/DashboardLayout";

const FollowUps = () => (
  <DashboardLayout title="Follow-Ups" subtitle="Track pending follow-ups">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Follow-Ups</h2>
        <p className="text-muted-foreground">Manage scheduled callbacks and follow-up tasks.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default FollowUps;
