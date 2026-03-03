import DashboardLayout from "@/components/DashboardLayout";

const Lists = () => (
  <DashboardLayout title="Lists" subtitle="Organize contacts into lists">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Lists</h2>
        <p className="text-muted-foreground">Create and manage contact lists.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Lists;
