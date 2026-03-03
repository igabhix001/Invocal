import DashboardLayout from "@/components/DashboardLayout";

const DncList = () => (
  <DashboardLayout title="DNC List" subtitle="Do Not Call registry">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">DNC List</h2>
        <p className="text-muted-foreground">Manage numbers that should not be called.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default DncList;
