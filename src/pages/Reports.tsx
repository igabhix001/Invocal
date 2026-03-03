import DashboardLayout from "@/components/DashboardLayout";

const Reports = () => (
  <DashboardLayout title="Reports" subtitle="Custom reporting and insights">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Reports</h2>
        <p className="text-muted-foreground">Generate and export custom reports.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Reports;
