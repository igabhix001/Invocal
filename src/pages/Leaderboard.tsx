import DashboardLayout from "@/components/DashboardLayout";

const Leaderboard = () => (
  <DashboardLayout title="Leaderboard" subtitle="Team performance rankings">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Leaderboard</h2>
        <p className="text-muted-foreground">View team rankings and performance metrics.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Leaderboard;
