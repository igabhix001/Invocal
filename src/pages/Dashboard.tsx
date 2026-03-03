import DashboardLayout from "@/components/DashboardLayout";

const Dashboard = () => (
  <DashboardLayout title="Dashboard" subtitle="Overview of your performance">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Dashboard</h2>
        <p className="text-muted-foreground">KPIs, activity feed, and call volume charts coming soon.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Dashboard;
